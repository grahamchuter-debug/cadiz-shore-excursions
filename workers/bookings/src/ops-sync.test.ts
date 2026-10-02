import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import worker from "./index";
import { countEmailOutbox, getBookingByReference, updateBookingState } from "./db";
import { createMemoryD1 } from "./memory-d1";
import { syncBookingsToOps } from "./ops-sync";
import { setStripeFactoryForTests } from "./stripe";
import type { StripeClient } from "./stripe";

const SECRET = "ops-sync-test-secret";

function jsonReq(url: string, body: unknown, extraHeaders: Record<string, string> = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...extraHeaders },
    body: JSON.stringify(body),
  });
}

function payload(sessionId: string) {
  return {
    productId: "seville-on-your-own",
    bookingSessionId: sessionId,
    guests: { adults: 1, children: 0, infants: 0 },
    customer: { name: "Alex Traveller", email: "alex@example.com", phone: "+447700900123" },
    cruise: {
      date: "2026-06-15",
      shipName: "Celebrity Ascent",
      shipSlug: "celebrity-ascent",
      cruiseLine: "Celebrity Cruises",
      isCustomShip: false,
      scheduleMatched: false,
    },
    confirmationAcknowledged: true,
    clientDisplayedTotalCents: 8800,
  };
}

function mockStripe() {
  const sessions = new Map<string, Record<string, unknown>>();
  const stripe = {
    checkout: {
      sessions: {
        create: async (args: { metadata?: { booking_ref?: string } }) => {
          const id = `cs_test_${sessions.size + 1}`;
          sessions.set(id, {
            id,
            url: `https://checkout.test/${id}`,
            client_reference_id: args.metadata?.booking_ref ?? null,
            payment_status: "unpaid",
            payment_intent: `pi_test_${sessions.size + 1}`,
          });
          return sessions.get(id);
        },
        retrieve: async (id: string) => sessions.get(id),
      },
    },
    refunds: {
      create: async () => ({ id: "re_test_1", status: "succeeded", amount: 8800 }),
    },
    webhooks: {
      constructEventAsync: async (payloadText: string) => JSON.parse(payloadText),
    },
  };
  setStripeFactoryForTests(() => stripe as unknown as StripeClient);
}

type Pushed = { headers: Headers; body: string; json: { booking: Record<string, unknown> } & Record<string, unknown> };

function fakeOps(respond: () => Response = () => Response.json({ ok: true, outcome: "created" })) {
  const pushed: Pushed[] = [];
  return {
    pushed,
    fetcher: {
      async fetch(request: Request) {
        const body = await request.text();
        pushed.push({ headers: request.headers, body, json: JSON.parse(body) });
        return respond();
      },
    },
  };
}

function testEnv(ops: ReturnType<typeof fakeOps>, extra: Record<string, unknown> = {}): Env {
  return {
    PAYMENTS_MODE: "test",
    CORS_ALLOWED_ORIGINS: "http://localhost:3000",
    SITE_BASE_URL: "http://localhost:3000",
    OPERATOR_PORTAL_BASE_URL: "https://bookings.test",
    STRIPE_SECRET_KEY: "sk_test_mock",
    STRIPE_WEBHOOK_SECRET: "whsec_mock",
    OPERATOR_TEST_TOKEN: "operator-test",
    OPS: ops.fetcher,
    OPS_SYNC_MODE: "live",
    OPS_SYNC_SECRET: SECRET,
    DB: createMemoryD1(),
    ...extra,
  } as unknown as Env;
}

async function createCheckout(env: Env, sessionId: string) {
  const created = await worker.fetch(jsonReq("http://bookings.test/api/bookings/checkout", payload(sessionId)), env);
  const json = (await created.json()) as { ok: boolean; reference: string; sessionId: string };
  assert.equal(json.ok, true);
  return json;
}

async function paidBooking(env: Env, sessionId: string): Promise<string> {
  const { reference } = await createCheckout(env, sessionId);
  await updateBookingState(env, reference, {
    status: "requested",
    payment_status: "paid",
    stripe_payment_intent_id: "pi_test_1",
  });
  return reference;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

test("a paid booking is pushed once as a signed snapshot without passenger details", async () => {
  mockStripe();
  const ops = fakeOps();
  const env = testEnv(ops);
  const reference = await paidBooking(env, "sess-ops-paid");
  await createCheckout(env, "sess-ops-unpaid");

  const first = await syncBookingsToOps(env);
  assert.deepEqual(first, { mode: "live", attempted: 1, succeeded: 1, failed: 0 });
  const [push] = ops.pushed;
  assert.equal(push.headers.get("x-wowatour-source"), "cadiz");
  assert.equal(push.headers.get("x-wowatour-dry-run"), null);
  const timestamp = push.headers.get("x-wowatour-timestamp");
  const expected = `v1=${createHmac("sha256", SECRET).update(`${timestamp}.${push.body}`).digest("hex")}`;
  assert.equal(push.headers.get("x-wowatour-signature"), expected);

  assert.equal(push.json.schema, "wowatour.direct-booking.v1");
  assert.equal(push.json.source, "cadiz");
  const booking = push.json.booking;
  assert.equal(booking.reference, reference);
  assert.equal(booking.productId, "seville-on-your-own");
  assert.equal(booking.serviceDate, "2026-06-15");
  assert.equal(booking.status, "requested");
  assert.equal(booking.paymentStatus, "paid");
  assert.equal(booking.amountTotal, "88.00");
  assert.equal(booking.currency, "EUR");
  assert.equal(booking.refundedAmount, null);
  assert.equal(booking.supplierConfirmation, null);
  assert.equal(booking.customerConfirmation, null);
  assert.deepEqual(booking.leadCustomer, { name: "Alex Traveller", email: "alex@example.com", phone: "+447700900123" });
  assert.equal(booking.adminUrl, `https://bookings.test/admin/bookings/${reference}`);
  assert.doesNotMatch(push.body, /passengers_encrypted|payload_json|stripe|passport/i);

  const again = await syncBookingsToOps(env);
  assert.equal(again.attempted, 0);
  assert.equal(ops.pushed.length, 1);
  setStripeFactoryForTests(null);
});

test("the Stripe payment webhook pushes the newly paid booking", async () => {
  mockStripe();
  const ops = fakeOps();
  const env = testEnv(ops);
  const created = await createCheckout(env, "sess-ops-hook");
  const event = {
    id: "evt_ops_hook",
    type: "checkout.session.completed",
    data: {
      object: {
        id: created.sessionId,
        payment_status: "paid",
        payment_intent: "pi_test_1",
        client_reference_id: created.reference,
        metadata: { booking_ref: created.reference },
        customer_details: {},
      },
    },
  };
  const response = await worker.fetch(
    new Request("http://bookings.test/api/stripe/webhook", {
      method: "POST",
      headers: { "Stripe-Signature": "test", "content-type": "application/json" },
      body: JSON.stringify(event),
    }),
    env,
  );
  assert.equal(((await response.json()) as { ok: boolean }).ok, true);
  assert.equal(ops.pushed.length, 1);
  assert.equal(ops.pushed[0].json.booking.reference, created.reference);
  assert.equal(ops.pushed[0].json.booking.paymentStatus, "paid");
  setStripeFactoryForTests(null);
});

test("confirming pushes supplier confirmation and the sent customer email immediately", async () => {
  mockStripe();
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => Response.json({ id: "msg_test_1" })) as typeof fetch;
  try {
    const ops = fakeOps();
    const env = testEnv(ops, {
      EMAIL_SENDING_ENABLED: "true",
      RESEND_API_KEY: "re_test",
      EMAIL_FROM: "bookings@notifications.wowatour.com",
    });
    const reference = await paidBooking(env, "sess-ops-confirm");
    await syncBookingsToOps(env);
    await tick();

    const confirm = await worker.fetch(
      jsonReq("http://bookings.test/api/bookings/operator/confirm", { reference }, { "X-Cadiz-Operator-Token": "operator-test" }),
      env,
    );
    assert.equal(((await confirm.json()) as { ok: boolean }).ok, true);
    assert.equal(await countEmailOutbox(env, reference, "customer_confirmed"), 1);

    assert.equal(ops.pushed.length, 2);
    const booking = ops.pushed[1].json.booking as {
      status: string;
      version: string;
      supplierConfirmation: { confirmedAt: string } | null;
      customerConfirmation: { sentAt: string } | null;
    };
    assert.equal(booking.status, "confirmed");
    assert.ok(booking.supplierConfirmation?.confirmedAt);
    assert.ok(booking.customerConfirmation?.sentAt);
    assert.ok(booking.version >= booking.customerConfirmation.sentAt);
    assert.ok(booking.version > (ops.pushed[0].json.booking.version as string));

    assert.equal((await syncBookingsToOps(env)).attempted, 0);
  } finally {
    globalThis.fetch = realFetch;
    setStripeFactoryForTests(null);
  }
});

test("declining pushes the refunded, declined state", async () => {
  mockStripe();
  const ops = fakeOps();
  const env = testEnv(ops);
  const reference = await paidBooking(env, "sess-ops-decline");
  await syncBookingsToOps(env);
  await tick();

  const decline = await worker.fetch(
    jsonReq("http://bookings.test/api/bookings/operator/decline", { reference }, { "X-Cadiz-Operator-Token": "operator-test" }),
    env,
  );
  assert.equal(((await decline.json()) as { ok: boolean }).ok, true);
  const booking = ops.pushed.at(-1)?.json.booking;
  assert.equal(booking?.status, "supplier_declined");
  assert.equal(booking?.paymentStatus, "refunded");
  assert.equal(booking?.refundedAmount, "88.00");
  assert.equal(booking?.supplierConfirmation, null);
  setStripeFactoryForTests(null);
});

test("failed pushes back off and retry; dry runs never count as synced", async () => {
  mockStripe();
  let status = 503;
  const ops = fakeOps(() =>
    status === 200 ? Response.json({ ok: true, outcome: "created" }) : Response.json({ ok: false, error: "down" }, { status }),
  );
  const env = testEnv(ops);
  const reference = await paidBooking(env, "sess-ops-retry");
  const now = new Date();

  assert.deepEqual(await syncBookingsToOps(env, { now }), { mode: "live", attempted: 1, succeeded: 0, failed: 1 });
  assert.equal((await syncBookingsToOps(env, { now })).attempted, 0, "waits for backoff");

  status = 200;
  const later = new Date(now.getTime() + 2 * 60_000);
  assert.equal((await syncBookingsToOps(env, { now: later })).succeeded, 1);
  assert.equal((await syncBookingsToOps(env, { now: later })).attempted, 0);

  const dryOps = fakeOps(() => Response.json({ ok: true, outcome: "created", dryRun: true }));
  const dryEnv = testEnv(dryOps, { OPS_SYNC_MODE: "dry_run" });
  await paidBooking(dryEnv, "sess-ops-dry");
  assert.equal((await syncBookingsToOps(dryEnv)).succeeded, 1);
  assert.equal(dryOps.pushed[0].headers.get("x-wowatour-dry-run"), "1");
  assert.equal((await syncBookingsToOps(dryEnv)).attempted, 0);
  const liveEnv = { ...dryEnv, OPS_SYNC_MODE: "live" } as Env;
  assert.equal((await syncBookingsToOps(liveEnv)).succeeded, 1, "live still sends after a dry run");
  assert.equal(dryOps.pushed[1].headers.get("x-wowatour-dry-run"), null);
  void reference;
  setStripeFactoryForTests(null);
});

test("sync is a no-op when off or unconfigured, and the cron sweep runs it", async () => {
  mockStripe();
  const ops = fakeOps();
  const offEnv = testEnv(ops, { OPS_SYNC_MODE: undefined });
  await paidBooking(offEnv, "sess-ops-off");
  assert.equal((await syncBookingsToOps(offEnv)).skipped, "off");
  assert.equal((await syncBookingsToOps({ ...offEnv, OPS_SYNC_MODE: "live", OPS_SYNC_SECRET: "" } as Env)).skipped, "not_configured");
  assert.equal(ops.pushed.length, 0);

  const env = { ...offEnv, OPS_SYNC_MODE: "live" } as Env;
  const pending: Promise<unknown>[] = [];
  await worker.scheduled({} as ScheduledController, env, {
    waitUntil: (promise: Promise<unknown>) => pending.push(promise),
    passThroughOnException: () => {},
  } as unknown as ExecutionContext);
  await Promise.all(pending);
  assert.equal(ops.pushed.length, 1);
  const stored = await getBookingByReference(env, ops.pushed[0].json.booking.reference as string);
  assert.equal(stored?.status, "requested", "sync never changes the booking");
  setStripeFactoryForTests(null);
});
