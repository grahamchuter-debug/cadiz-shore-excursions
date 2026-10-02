import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "./index";
import { setAccessJwksFetcherForTests } from "./access-auth";
import {
  countEmailOutbox,
  getBookingByReference,
  getRetryableEmailOutbox,
  insertBooking,
  type BookingRow,
} from "./db";
import { createMemoryD1 } from "./memory-d1";
import { enqueuePostPaymentNotifications } from "./notify";
import { listOperatorAudit } from "./operator-tokens";
import { encryptPassengers } from "./passenger-crypto";
import { setStripeFactoryForTests, type StripeClient } from "./stripe";

const TEAM = "https://cadiz-test.cloudflareaccess.com";
const AUD = "cadiz-admin-aud-test";
const ADMIN_EMAIL = "ops@wowatour.com";
const ORIGIN = "https://bookings.cadizshoreexcursions.com";
/** Tests only — never a production secret. */
const TEST_PASSENGER_KEY = btoa(String.fromCharCode(...new Array(32).fill(7)));

const PASSENGERS = [
  { fullName: "Margaret Meyer", passportNumber: "PA1234567", dateOfBirth: "1961-04-12", nationality: "US" },
  { fullName: "Robert Meyer", passportNumber: "PB7654321", dateOfBirth: "1959-09-30", nationality: "US" },
];

type KeyMaterial = { privateKey: CryptoKey; publicJwk: JsonWebKey & { kid: string } };
let signingKeys: Promise<{ trusted: KeyMaterial; attacker: KeyMaterial }> | null = null;

async function generate(kid: string): Promise<KeyMaterial> {
  const pair = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const publicJwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey & { kid: string };
  publicJwk.kid = kid;
  return { privateKey: pair.privateKey, publicJwk };
}

async function keys() {
  signingKeys ??= (async () => ({ trusted: await generate("kid-trusted"), attacker: await generate("kid-trusted") }))();
  const k = await signingKeys;
  setAccessJwksFetcherForTests(async () => ({ keys: [k.trusted.publicJwk] }));
  return k;
}

function b64url(input: string | Uint8Array): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function signJwt(claims: Record<string, unknown>, material?: KeyMaterial): Promise<string> {
  const signer = material ?? (await keys()).trusted;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", kid: signer.publicJwk.kid, typ: "JWT" }));
  const payload = b64url(
    JSON.stringify({ iss: TEAM, aud: [AUD], email: ADMIN_EMAIL, sub: "user-1", iat: now, nbf: now, exp: now + 600, ...claims }),
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", signer.privateKey, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64url(new Uint8Array(signature))}`;
}

function liveEnv(overrides: Record<string, unknown> = {}): Env {
  return {
    PAYMENTS_MODE: "live",
    BOOKINGS_ENABLED: "true",
    STRIPE_SECRET_KEY: "sk_live_mock",
    PASSENGER_DATA_ENCRYPTION_KEY: TEST_PASSENGER_KEY,
    OPERATOR_PORTAL_BASE_URL: ORIGIN,
    ACCESS_TEAM_DOMAIN: TEAM,
    ACCESS_AUD: AUD,
    DB: createMemoryD1(),
    ...overrides,
  } as unknown as Env;
}

function mockStripe() {
  let refunds = 0;
  const stripe = {
    checkout: { sessions: { retrieve: async () => ({ payment_status: "paid", payment_intent: "pi_live_1" }) } },
    refunds: {
      create: async () => {
        refunds += 1;
        return { id: `re_live_${refunds}`, status: "succeeded", amount: 45800 };
      },
    },
  };
  setStripeFactoryForTests(() => stripe as unknown as StripeClient);
  return { refunds: () => refunds };
}

/** Mirrors a booking already written by the live checkout before the admin area existed. */
async function seedExistingSevilleBooking(env: Env, reference = "W2CDZ-4D7B82JE"): Promise<string> {
  const encrypted = await encryptPassengers(PASSENGERS, TEST_PASSENGER_KEY);
  const now = "2026-09-26T15:28:51.114Z";
  const row: BookingRow = {
    id: crypto.randomUUID(),
    booking_reference: reference,
    booking_session_id: `sess-${reference}`,
    destination_id: "cadiz",
    product_id: "small-group-seville",
    product_name: "Small-Group Seville — Cathedral & Real Alcázar",
    cruise_date: "2026-10-14",
    ship_name: "Test Ship",
    ship_slug: "test-ship",
    guest_count: 2,
    adults: 2,
    children: 0,
    infants: 0,
    unit_amount_cents: 22900,
    amount_total_cents: 45800,
    currency: "EUR",
    customer_name: "Margaret Meyer",
    customer_email: "customer@example.com",
    customer_phone: "+15555550100",
    operational_notes: null,
    status: "requested",
    payment_status: "paid",
    stripe_checkout_session_id: "cs_live_1",
    stripe_payment_intent_id: "pi_live_1",
    stripe_refund_id: null,
    idempotency_key: `checkout:${reference}`,
    payload_json: JSON.stringify({ productId: "small-group-seville" }),
    passengers_encrypted: encrypted!.ciphertext,
    passengers_count: encrypted!.passengerCount,
    passengers_redacted_at: null,
    created_at: now,
    updated_at: now,
  };
  await insertBooking(env, row);
  return reference;
}

async function adminGet(env: Env, path: string, jwt?: string, extraHeaders: Record<string, string> = {}) {
  const headers: Record<string, string> = { ...extraHeaders };
  if (jwt) headers["Cf-Access-Jwt-Assertion"] = jwt;
  return worker.fetch(new Request(`${ORIGIN}${path}`, { headers }), env);
}

async function adminPost(env: Env, path: string, jwt: string, form: Record<string, string> = {}, origin: string | null = ORIGIN) {
  const headers: Record<string, string> = {
    "Cf-Access-Jwt-Assertion": jwt,
    "content-type": "application/x-www-form-urlencoded",
  };
  if (origin) headers.Origin = origin;
  return worker.fetch(new Request(`${ORIGIN}${path}`, { method: "POST", headers, body: new URLSearchParams(form) }), env);
}

test("admin is disabled (fail closed) when Access is not configured", async () => {
  const env = liveEnv({ ACCESS_TEAM_DOMAIN: undefined, ACCESS_AUD: undefined });
  await seedExistingSevilleBooking(env);
  const response = await adminGet(env, "/admin/bookings/W2CDZ-4D7B82JE", await signJwt({}));
  assert.equal(response.status, 503);
  const html = await response.text();
  assert.doesNotMatch(html, /PA1234567|Margaret/);
});

test("admin rejects a non-Access team domain so JWKS cannot be pointed elsewhere", async () => {
  const env = liveEnv({ ACCESS_TEAM_DOMAIN: "https://evil.example.com" });
  const response = await adminGet(env, "/admin/bookings", await signJwt({ iss: "https://evil.example.com" }));
  assert.equal(response.status, 503);
});

test("admin rejects requests without a valid Access JWT and never leaks passenger data", async () => {
  const { attacker } = await keys();
  const env = liveEnv();
  await seedExistingSevilleBooking(env);
  const path = "/admin/bookings/W2CDZ-4D7B82JE";
  const cases: Array<[string, string | undefined, Record<string, string>?]> = [
    ["no token", undefined],
    ["spoofed identity header only", undefined, { "Cf-Access-Authenticated-User-Email": ADMIN_EMAIL }],
    ["garbage token", "not.a.jwt"],
    ["forged signature (same kid, attacker key)", await signJwt({}, attacker)],
    ["wrong audience", await signJwt({ aud: ["some-other-app"] })],
    ["wrong issuer", await signJwt({ iss: "https://other-team.cloudflareaccess.com" })],
    ["expired", await signJwt({ exp: Math.floor(Date.now() / 1000) - 3600 })],
    ["no email (service token)", await signJwt({ email: undefined, common_name: "svc" })],
  ];
  for (const [label, jwt, headers] of cases) {
    const response = await adminGet(env, path, jwt, headers);
    assert.equal(response.status, 403, label);
    const html = await response.text();
    assert.doesNotMatch(html, /PA1234567|PB7654321|Margaret|customer@example\.com/, label);
  }
  assert.equal((await listOperatorAudit(env, "W2CDZ-4D7B82JE")).length, 0);
});

test("optional email allowlist is enforced after JWT verification", async () => {
  const env = liveEnv({ ADMIN_ALLOWED_EMAILS: "someone-else@wowatour.com" });
  const response = await adminGet(env, "/admin/bookings", await signJwt({}));
  assert.equal(response.status, 403);
  const allowed = liveEnv({ ADMIN_ALLOWED_EMAILS: ` ${ADMIN_EMAIL.toUpperCase()} , x@y.com` });
  assert.equal((await adminGet(allowed, "/admin/bookings", await signJwt({}))).status, 200);
});

test("existing live booking W2CDZ-4D7B82JE shows every passenger and audits the view", async () => {
  const env = liveEnv();
  await seedExistingSevilleBooking(env);
  const jwt = await signJwt({});

  const search = await adminGet(env, "/admin/bookings?ref=%20w2cdz-4d7b82je%20", jwt);
  assert.equal(search.status, 303);
  assert.equal(search.headers.get("location"), "/admin/bookings/W2CDZ-4D7B82JE");

  const response = await adminGet(env, "/admin/bookings/W2CDZ-4D7B82JE", jwt);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.equal(response.headers.get("access-control-allow-origin"), null);
  assert.match(response.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  const html = await response.text();
  for (const p of PASSENGERS) {
    assert.match(html, new RegExp(p.fullName));
    assert.match(html, new RegExp(p.passportNumber));
    assert.match(html, new RegExp(p.dateOfBirth));
  }
  assert.match(html, /Nationality/);
  assert.match(html, /Confirm booking/);
  assert.match(html, new RegExp(`Signed in as ${ADMIN_EMAIL}`));

  const audit = await listOperatorAudit(env, "W2CDZ-4D7B82JE");
  assert.equal(audit.length, 1);
  assert.equal(audit[0]!.action_type, "view_passengers");
  assert.equal(audit[0]!.source, "access");
  assert.equal(audit[0]!.actor, ADMIN_EMAIL);
  assert.doesNotMatch(JSON.stringify(audit), /PA1234567|PB7654321/);
});

test("passenger details are withheld if the audit write fails", async () => {
  const env = liveEnv();
  await seedExistingSevilleBooking(env);
  const realDb = env.DB;
  const failingDb = {
    prepare(sql: string) {
      if (sql.includes("INSERT INTO operator_audit_log")) throw new Error("D1 unavailable");
      return realDb.prepare(sql);
    },
  } as unknown as D1Database;
  const response = await adminGet({ ...env, DB: failingDb } as Env, "/admin/bookings/W2CDZ-4D7B82JE", await signJwt({}));
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /withheld/);
  assert.doesNotMatch(html, /PA1234567|PB7654321/);
});

test("search page lists recent bookings without passport numbers", async () => {
  const env = liveEnv();
  await seedExistingSevilleBooking(env);
  const response = await adminGet(env, "/admin/bookings", await signJwt({}));
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /W2CDZ-4D7B82JE/);
  assert.doesNotMatch(html, /PA1234567|PB7654321/);
  assert.equal((await listOperatorAudit(env, "W2CDZ-4D7B82JE")).length, 0);
});

test("admin confirm works in live mode, is audited with the Access identity, and rejects cross-origin posts", async () => {
  mockStripe();
  const env = liveEnv();
  await seedExistingSevilleBooking(env);
  const jwt = await signJwt({});
  const path = "/admin/bookings/W2CDZ-4D7B82JE/confirm";

  assert.equal((await adminPost(env, path, jwt, {}, "https://attacker.example")).status, 403);
  assert.equal((await adminPost(env, path, jwt, {}, null)).status, 403);
  assert.equal((await getBookingByReference(env, "W2CDZ-4D7B82JE"))?.status, "requested");

  const confirm = await adminPost(env, path, jwt);
  assert.equal(confirm.status, 303);
  assert.equal(confirm.headers.get("location"), "/admin/bookings/W2CDZ-4D7B82JE?notice=confirmed");
  assert.equal((await getBookingByReference(env, "W2CDZ-4D7B82JE"))?.status, "confirmed");
  assert.equal(await countEmailOutbox(env, "W2CDZ-4D7B82JE", "customer_confirmed"), 1);

  const audit = await listOperatorAudit(env, "W2CDZ-4D7B82JE");
  const confirmEntry = audit.find((e) => e.action_type === "confirm");
  assert.equal(confirmEntry?.result, "confirmed");
  assert.equal(confirmEntry?.actor, ADMIN_EMAIL);

  const [confirmedMail] = await getRetryableEmailOutbox(env, "W2CDZ-4D7B82JE");
  assert.doesNotMatch(confirmedMail?.payload_json ?? "", /PA1234567|PB7654321/);
  setStripeFactoryForTests(null);
});

test("admin decline requires the explicit refund confirmation step", async () => {
  const stripe = mockStripe();
  const env = liveEnv();
  await seedExistingSevilleBooking(env);
  const jwt = await signJwt({});
  const path = "/admin/bookings/W2CDZ-4D7B82JE/decline";

  const blocked = await adminPost(env, path, jwt);
  assert.equal(blocked.status, 400);
  assert.equal(stripe.refunds(), 0);

  const step = await adminGet(env, "/admin/bookings/W2CDZ-4D7B82JE?step=decline", jwt);
  assert.match(await step.text(), /name="confirmRefund" value="yes"/);

  const decline = await adminPost(env, path, jwt, { confirmRefund: "yes" });
  assert.equal(decline.status, 303);
  assert.equal(decline.headers.get("location"), "/admin/bookings/W2CDZ-4D7B82JE?notice=declined");
  const booking = await getBookingByReference(env, "W2CDZ-4D7B82JE");
  assert.equal(booking?.status, "supplier_declined");
  assert.equal(booking?.payment_status, "refunded");
  assert.equal(stripe.refunds(), 1);
  const entry = (await listOperatorAudit(env, "W2CDZ-4D7B82JE")).find((e) => e.action_type === "decline");
  assert.equal(entry?.actor, ADMIN_EMAIL);
  setStripeFactoryForTests(null);
});

test("legacy token review links redirect to the Access admin in live mode without revealing the booking", async () => {
  const env = liveEnv();
  await seedExistingSevilleBooking(env);
  const response = await worker.fetch(new Request(`${ORIGIN}/operator/review?ref=w2cdz-4d7b82je&t=abc`), env);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "/admin/bookings/W2CDZ-4D7B82JE");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(await response.text(), "");

  const invalid = await worker.fetch(new Request(`${ORIGIN}/operator/review?ref=%3Cscript%3E&t=abc`), env);
  assert.equal(invalid.status, 400);

  const action = await worker.fetch(
    new Request(`${ORIGIN}/operator/review/action`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ ref: "W2CDZ-4D7B82JE", t: "abc", action: "confirm" }),
    }),
    env,
  );
  assert.equal(action.status, 503);
  assert.equal((await getBookingByReference(env, "W2CDZ-4D7B82JE"))?.status, "requested");
});

test("live ACTION REQUIRED email links to the Access admin, not a token URL, and never includes passports", async () => {
  const env = liveEnv();
  await seedExistingSevilleBooking(env, "W2CDZ-NEWMAIL1");
  const booking = await getBookingByReference(env, "W2CDZ-NEWMAIL1");
  await enqueuePostPaymentNotifications(env, booking!);
  const ops = (await getRetryableEmailOutbox(env, "W2CDZ-NEWMAIL1")).find((row) => row.kind === "ops_request");
  assert.ok(ops);
  const payload = ops.payload_json ?? "";
  assert.match(payload, /https:\/\/bookings\.cadizshoreexcursions\.com\/admin\/bookings\/W2CDZ-NEWMAIL1/);
  assert.doesNotMatch(payload, /operator\/review/);
  assert.doesNotMatch(payload, /PA1234567|PB7654321/);
});

type LiveSeed = {
  reference: string;
  productId: "seville-on-your-own" | "small-group-seville";
  cruiseDate: string;
  guests: number;
  amountCents: number;
  enteredName: string;
  /** Value Stripe left in customer_name before the fulfilment fix. */
  storedName: string;
  withPassengers?: boolean;
};

const PAST = "2020-09-18";
const FUTURE = "2099-10-26";

/** Shapes mirror the six paid production bookings (names are synthetic). */
const SIX_PAID: LiveSeed[] = [
  { reference: "W2CDZ-S32N7HHW", productId: "seville-on-your-own", cruiseDate: PAST, guests: 1, amountCents: 8800, enteredName: "Sam Unchanged", storedName: "Sam Unchanged" },
  { reference: "W2CDZ-49XQ5SB9", productId: "seville-on-your-own", cruiseDate: "2020-09-23", guests: 2, amountCents: 17600, enteredName: "Patricia Entered", storedName: "Pat Cardholder" },
  { reference: "W2CDZ-KDJACZXD", productId: "small-group-seville", cruiseDate: "2099-10-07", guests: 2, amountCents: 45800, enteredName: "Kim Same Name", storedName: "Kim Same Name", withPassengers: true },
  { reference: "W2CDZ-4D7B82JE", productId: "small-group-seville", cruiseDate: "2099-10-14", guests: 2, amountCents: 45800, enteredName: "Margaret Ann Meyer", storedName: "M Meyer Cardholder", withPassengers: true },
  { reference: "W2CDZ-PSXH8H8C", productId: "seville-on-your-own", cruiseDate: "2099-10-16", guests: 2, amountCents: 17600, enteredName: "Lee Typed Name", storedName: "Lee Other Card" },
  { reference: "W2CDZ-YH6U2QSU", productId: "seville-on-your-own", cruiseDate: FUTURE, guests: 2, amountCents: 17600, enteredName: "Yvonne Entered", storedName: "" },
];

async function seedLiveBooking(env: Env, seed: LiveSeed, overrides: Partial<BookingRow> = {}): Promise<void> {
  const encrypted = seed.withPassengers ? await encryptPassengers(PASSENGERS, TEST_PASSENGER_KEY) : null;
  const suffix = seed.reference.slice(-4).toLowerCase();
  await insertBooking(env, {
    id: crypto.randomUUID(),
    booking_reference: seed.reference,
    booking_session_id: `sess-${seed.reference}`,
    destination_id: "cadiz",
    product_id: seed.productId,
    product_name: seed.productId === "small-group-seville" ? "Small-Group Seville — Cathedral & Real Alcázar" : "Seville On Your Own — Plaza de España & Free Time",
    cruise_date: seed.cruiseDate,
    ship_name: `Ship ${suffix}`,
    ship_slug: `ship-${suffix}`,
    guest_count: seed.guests,
    adults: seed.guests,
    children: 0,
    infants: 0,
    unit_amount_cents: seed.amountCents / seed.guests,
    amount_total_cents: seed.amountCents,
    currency: "EUR",
    customer_name: seed.storedName,
    customer_email: `guest-${suffix}@example.com`,
    customer_phone: `+44770090${suffix.length}${seed.guests}`,
    operational_notes: null,
    status: "requested",
    payment_status: "paid",
    stripe_checkout_session_id: `cs_live_${suffix}`,
    stripe_payment_intent_id: `pi_live_${suffix}`,
    stripe_refund_id: null,
    idempotency_key: `checkout:${seed.reference}`,
    payload_json: JSON.stringify({
      productId: seed.productId,
      customer: { name: ` ${seed.enteredName} `, email: `guest-${suffix}@example.com`, phone: "+447700900000" },
    }),
    passengers_encrypted: encrypted?.ciphertext ?? null,
    passengers_count: encrypted?.passengerCount ?? 0,
    passengers_redacted_at: null,
    created_at: "2026-09-26T15:28:51.114Z",
    updated_at: "2026-09-26T15:29:15.065Z",
    ...overrides,
  });
}

async function seedSixPaidPlusUnpaid(env: Env): Promise<void> {
  for (const seed of SIX_PAID) await seedLiveBooking(env, seed);
  await seedLiveBooking(
    env,
    { reference: "W2CDZ-UNPAID01", productId: "seville-on-your-own", cruiseDate: FUTURE, guests: 1, amountCents: 8800, enteredName: "Never Paid", storedName: "Never Paid" },
    { status: "payment_pending", payment_status: "unpaid", stripe_payment_intent_id: null },
  );
  await seedLiveBooking(
    env,
    { reference: "W2CDZ-FAILED01", productId: "seville-on-your-own", cruiseDate: FUTURE, guests: 1, amountCents: 8800, enteredName: "Card Failed", storedName: "Card Failed" },
    { status: "payment_failed", payment_status: "failed" },
  );
}

test("booking list shows all six paid bookings with contact, ship, guests and payment — and nothing unpaid or passport-related", async () => {
  const env = liveEnv();
  await seedSixPaidPlusUnpaid(env);
  const response = await adminGet(env, "/admin/bookings", await signJwt({}));
  assert.equal(response.status, 200);
  const html = await response.text();

  for (const seed of SIX_PAID) {
    const suffix = seed.reference.slice(-4).toLowerCase();
    assert.match(html, new RegExp(seed.reference), seed.reference);
    assert.match(html, new RegExp(`guest-${suffix}@example\\.com`), `${seed.reference} email`);
    assert.match(html, new RegExp(`Ship ${suffix}`), `${seed.reference} ship`);
    assert.match(html, new RegExp(seed.enteredName), `${seed.reference} entered name`);
  }
  assert.match(html, /€458/);
  assert.match(html, /€176/);
  assert.match(html, /6 paid bookings · 6 awaiting decision/);
  assert.doesNotMatch(html, /W2CDZ-UNPAID01|W2CDZ-FAILED01|Never Paid|Card Failed/);
  assert.doesNotMatch(html, /PA1234567|PB7654321|Margaret Meyer|Robert Meyer|1961-04-12/);
  assert.doesNotMatch(html, /pi_live_|cs_live_/);
  for (const seed of SIX_PAID) assert.equal((await listOperatorAudit(env, seed.reference)).length, 0);
});

test("past-dated bookings still awaiting a decision are flagged in the list and on the booking", async () => {
  const env = liveEnv();
  await seedSixPaidPlusUnpaid(env);
  const jwt = await signJwt({});
  const html = await (await adminGet(env, "/admin/bookings", jwt)).text();
  assert.equal(html.match(/Tour date passed — needs review/g)?.length, 2);
  assert.match(html, /2 with tour date passed/);

  const past = await (await adminGet(env, "/admin/bookings/W2CDZ-49XQ5SB9", jwt)).text();
  assert.match(past, /Tour date passed — needs review/);
  const upcoming = await (await adminGet(env, "/admin/bookings/W2CDZ-YH6U2QSU", jwt)).text();
  assert.doesNotMatch(upcoming, /Tour date passed/);
});

test("list filters: awaiting decision, upcoming and past", async () => {
  const env = liveEnv();
  await seedSixPaidPlusUnpaid(env);
  await seedLiveBooking(
    env,
    { reference: "W2CDZ-CONFIRM1", productId: "seville-on-your-own", cruiseDate: FUTURE, guests: 2, amountCents: 17600, enteredName: "Already Confirmed", storedName: "Already Confirmed" },
    { status: "confirmed" },
  );
  const jwt = await signJwt({});
  const awaiting = await (await adminGet(env, "/admin/bookings?view=awaiting", jwt)).text();
  assert.doesNotMatch(awaiting, /W2CDZ-CONFIRM1/);
  assert.match(awaiting, /W2CDZ-YH6U2QSU/);
  const upcoming = await (await adminGet(env, "/admin/bookings?view=upcoming", jwt)).text();
  assert.match(upcoming, /W2CDZ-CONFIRM1/);
  assert.doesNotMatch(upcoming, /W2CDZ-49XQ5SB9|W2CDZ-S32N7HHW/);
  const past = await (await adminGet(env, "/admin/bookings?view=past", jwt)).text();
  assert.match(past, /W2CDZ-49XQ5SB9/);
  assert.doesNotMatch(past, /W2CDZ-YH6U2QSU|W2CDZ-CONFIRM1/);
  const all = await (await adminGet(env, "/admin/bookings?view=nonsense", jwt)).text();
  assert.match(all, /W2CDZ-CONFIRM1/);
  assert.match(all, /W2CDZ-S32N7HHW/);
});

test("original entered names are shown for bookings Stripe overwrote, alongside the payment-record name", async () => {
  const env = liveEnv();
  await seedSixPaidPlusUnpaid(env);
  const jwt = await signJwt({});

  const blank = await (await adminGet(env, "/admin/bookings/W2CDZ-YH6U2QSU", jwt)).text();
  assert.match(blank, /Customer \(lead passenger\)<\/dt><dd>Yvonne Entered</);
  assert.doesNotMatch(blank, /Name on payment record/);

  const overwritten = await (await adminGet(env, "/admin/bookings/W2CDZ-PSXH8H8C", jwt)).text();
  assert.match(overwritten, /Customer \(lead passenger\)<\/dt><dd>Lee Typed Name</);
  assert.match(overwritten, /Name on payment record<\/dt><dd>Lee Other Card</);
  assert.match(overwritten, /pi_live_8h8c/);

  const unchanged = await (await adminGet(env, "/admin/bookings/W2CDZ-S32N7HHW", jwt)).text();
  assert.doesNotMatch(unchanged, /Name on payment record/);
});

test("viewing the admin never modifies stored bookings or payment records", async () => {
  const env = liveEnv();
  await seedSixPaidPlusUnpaid(env);
  const before = await Promise.all(SIX_PAID.map((s) => getBookingByReference(env, s.reference)));
  const jwt = await signJwt({});
  await adminGet(env, "/admin/bookings", jwt);
  for (const view of ["awaiting", "upcoming", "past"]) await adminGet(env, `/admin/bookings?view=${view}`, jwt);
  for (const seed of SIX_PAID) await adminGet(env, `/admin/bookings/${seed.reference}`, jwt);
  const after = await Promise.all(SIX_PAID.map((s) => getBookingByReference(env, s.reference)));
  assert.deepEqual(after, before);
});

test("confirming a booking whose name Stripe blanked emails the customer by their entered name", async () => {
  mockStripe();
  const env = liveEnv();
  await seedLiveBooking(env, SIX_PAID[5]!);
  const confirm = await adminPost(env, "/admin/bookings/W2CDZ-YH6U2QSU/confirm", await signJwt({}));
  assert.equal(confirm.status, 303);
  const mail = (await getRetryableEmailOutbox(env, "W2CDZ-YH6U2QSU")).find((row) => row.kind === "customer_confirmed");
  assert.ok(mail);
  assert.match(mail.payload_json ?? "", /Great news, Yvonne — your places are confirmed/);
  const stored = await getBookingByReference(env, "W2CDZ-YH6U2QSU");
  assert.equal(stored?.status, "confirmed");
  assert.equal(stored?.payment_status, "paid");
  assert.equal(stored?.stripe_payment_intent_id, "pi_live_2qsu");
  setStripeFactoryForTests(null);
});
