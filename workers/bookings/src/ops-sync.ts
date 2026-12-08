/**
 * Pushes paid Cadiz bookings to wowatour-ops over the `OPS` service binding.
 *
 * Runs right after Stripe webhooks and operator confirm/decline, and on the cron
 * sweep (retries with backoff, picks up late confirmation emails, backfills
 * bookings that predate the integration). It only reads booking state — it never
 * sends emails or changes bookings — and it never throws into the caller.
 *
 * OPS_SYNC_MODE: "off" (default) | "dry_run" (Ops reports, writes nothing) | "live".
 */
import {
  centsToAmount,
  latestInstant,
  OPS_SNAPSHOT_SCHEMA,
  opsSyncMode,
  pushOpsSnapshot,
  type OpsBookingSnapshot,
  type OpsFetcher,
  type OpsSyncMode,
} from "../../../shared/world-booking/ops-sync";
import { enteredCustomerName } from "./customer-name";
import { isInternalTestBooking, type BookingRow } from "./db";
import { buildAdminBookingUrl, operatorPortalBaseUrl } from "./operator-tokens";

export type OpsSyncEnv = {
  DB: D1Database;
  OPS?: OpsFetcher;
  OPS_SYNC_MODE?: string;
  OPS_SYNC_SECRET?: string;
  OPS_SYNC_SOURCE?: string;
  OPERATOR_PORTAL_BASE_URL?: string;
};

export type OpsSyncStateRow = {
  booking_reference: string;
  synced_version: string | null;
  synced_at: string | null;
  last_outcome: string | null;
  dry_run_version: string | null;
  dry_run_outcome: string | null;
  attempts: number;
  last_error: string | null;
  last_attempt_at: string | null;
  next_attempt_at: string | null;
};

export type OpsSyncBookingRow = Pick<
  BookingRow,
  | "booking_reference"
  | "product_id"
  | "product_name"
  | "cruise_date"
  | "ship_name"
  | "guest_count"
  | "adults"
  | "children"
  | "infants"
  | "amount_total_cents"
  | "currency"
  | "customer_name"
  | "customer_email"
  | "customer_phone"
  | "operational_notes"
  | "payload_json"
  | "status"
  | "payment_status"
  | "passengers_count"
  | "internal_test"
  | "created_at"
  | "updated_at"
>;

export type OpsSyncSummary = {
  mode: OpsSyncMode;
  skipped?: "off" | "not_configured" | "error";
  attempted: number;
  succeeded: number;
  failed: number;
};

/** Pushes per run; keeps each invocation well inside Worker subrequest limits. */
const MAX_PUSHES_PER_RUN = 25;
const MAX_BACKOFF_MINUTES = 6 * 60;

export function opsBackoffMinutes(attempts: number): number {
  return Math.min(2 ** Math.max(attempts - 1, 0), MAX_BACKOFF_MINUTES);
}

function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function buildOpsSnapshot(
  env: Pick<OpsSyncEnv, "OPS_SYNC_SOURCE" | "OPERATOR_PORTAL_BASE_URL">,
  booking: OpsSyncBookingRow,
  facts: { confirmation: { actor: string | null; created_at: string } | null; customerConfirmedSentAt: string | null },
): OpsBookingSnapshot {
  const amountTotal = centsToAmount(booking.amount_total_cents);
  const supplierConfirmed = facts.confirmation != null || booking.status === "confirmed";
  const portal = operatorPortalBaseUrl(env);
  return {
    schema: OPS_SNAPSHOT_SCHEMA,
    source: env.OPS_SYNC_SOURCE?.trim() || "cadiz",
    booking: {
      reference: booking.booking_reference,
      version: latestInstant(booking.updated_at, facts.confirmation?.created_at, facts.customerConfirmedSentAt),
      createdAt: booking.created_at,
      productId: booking.product_id,
      productName: booking.product_name,
      serviceDate: booking.cruise_date,
      shipName: blankToNull(booking.ship_name),
      guests: {
        adults: booking.adults || booking.guest_count,
        children: booking.children,
        infants: booking.infants,
      },
      leadCustomer: {
        name: enteredCustomerName(booking),
        email: blankToNull(booking.customer_email),
        phone: blankToNull(booking.customer_phone),
      },
      notes: blankToNull(booking.operational_notes),
      status: booking.status,
      paymentStatus: booking.payment_status,
      amountTotal,
      currency: booking.currency.toUpperCase(),
      refundedAmount: booking.payment_status === "refunded" ? amountTotal : null,
      supplierConfirmation: supplierConfirmed
        ? {
            confirmedAt: facts.confirmation?.created_at ?? booking.updated_at,
            actor: facts.confirmation?.actor ?? null,
          }
        : null,
      customerConfirmation: facts.customerConfirmedSentAt ? { sentAt: facts.customerConfirmedSentAt } : null,
      passengerDetailsCount: booking.passengers_count ?? 0,
      adminUrl: portal ? buildAdminBookingUrl(portal, booking.booking_reference) : null,
    },
  };
}

async function loadSyncInputs(env: OpsSyncEnv) {
  const [bookings, confirmations, emails, states] = [
    await env.DB.prepare(
      `SELECT b.booking_reference, b.product_id, b.product_name, b.cruise_date, b.ship_name, b.guest_count,
              b.adults, b.children, b.infants, b.amount_total_cents, b.currency, b.customer_name,
              b.customer_email, b.customer_phone, b.operational_notes, b.payload_json, b.status,
              b.payment_status, b.passengers_count, b.internal_test, b.created_at, b.updated_at
       FROM bookings b
       WHERE b.status NOT IN ('draft', 'payment_pending', 'payment_failed')
       ORDER BY b.created_at ASC`,
    ).all<OpsSyncBookingRow>(),
    await env.DB.prepare(
      `SELECT booking_reference, actor, created_at FROM operator_audit_log
       WHERE action_type = 'confirm' AND result = 'confirmed'
       ORDER BY created_at ASC`,
    ).all<{ booking_reference: string; actor: string | null; created_at: string }>(),
    await env.DB.prepare(
      `SELECT booking_reference, sent_at FROM email_outbox
       WHERE kind = 'customer_confirmed' AND sent_at IS NOT NULL`,
    ).all<{ booking_reference: string; sent_at: string }>(),
    await env.DB.prepare(`SELECT * FROM ops_sync_state`).all<OpsSyncStateRow>(),
  ];
  const firstConfirmation = new Map<string, { actor: string | null; created_at: string }>();
  for (const row of confirmations.results ?? []) {
    if (!firstConfirmation.has(row.booking_reference)) firstConfirmation.set(row.booking_reference, row);
  }
  return {
    bookings: bookings.results ?? [],
    confirmation: firstConfirmation,
    confirmationSentAt: new Map((emails.results ?? []).map((row) => [row.booking_reference, row.sent_at])),
    state: new Map((states.results ?? []).map((row) => [row.booking_reference, row])),
  };
}

async function saveSyncState(env: OpsSyncEnv, row: OpsSyncStateRow): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO ops_sync_state (
       booking_reference, synced_version, synced_at, last_outcome, dry_run_version, dry_run_outcome,
       attempts, last_error, last_attempt_at, next_attempt_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(booking_reference) DO UPDATE SET
       synced_version = excluded.synced_version,
       synced_at = excluded.synced_at,
       last_outcome = excluded.last_outcome,
       dry_run_version = excluded.dry_run_version,
       dry_run_outcome = excluded.dry_run_outcome,
       attempts = excluded.attempts,
       last_error = excluded.last_error,
       last_attempt_at = excluded.last_attempt_at,
       next_attempt_at = excluded.next_attempt_at`,
  )
    .bind(
      row.booking_reference,
      row.synced_version,
      row.synced_at,
      row.last_outcome,
      row.dry_run_version,
      row.dry_run_outcome,
      row.attempts,
      row.last_error,
      row.last_attempt_at,
      row.next_attempt_at,
    )
    .run();
}

/**
 * Pushes every paid booking whose current state Ops has not yet accepted.
 * `reference` pushes just that booking immediately, ignoring any retry backoff.
 */
export async function syncBookingsToOps(
  env: OpsSyncEnv,
  options: { reference?: string; now?: Date } = {},
): Promise<OpsSyncSummary> {
  const mode = opsSyncMode(env.OPS_SYNC_MODE);
  const summary: OpsSyncSummary = { mode, attempted: 0, succeeded: 0, failed: 0 };
  if (mode === "off") return { ...summary, skipped: "off" };
  const secret = env.OPS_SYNC_SECRET?.trim();
  if (!env.OPS || !secret) {
    console.warn(JSON.stringify({ ops_sync: true, skipped: "not_configured", hasBinding: Boolean(env.OPS), hasSecret: Boolean(secret) }));
    return { ...summary, skipped: "not_configured" };
  }

  try {
    const now = options.now ?? new Date();
    const nowIso = now.toISOString();
    const inputs = await loadSyncInputs(env);
    for (const booking of inputs.bookings) {
      if (summary.attempted >= MAX_PUSHES_PER_RUN) break;
      if (options.reference && booking.booking_reference !== options.reference) continue;
      // Keep internal dress-rehearsal bookings auditable in the site back office,
      // but do not push them into the central commercial performance ledger yet.
      if (isInternalTestBooking({ internal_test: booking.internal_test ?? 0, operational_notes: booking.operational_notes })) {
        continue;
      }

      const snapshot = buildOpsSnapshot(env, booking, {
        confirmation: inputs.confirmation.get(booking.booking_reference) ?? null,
        customerConfirmedSentAt: inputs.confirmationSentAt.get(booking.booking_reference) ?? null,
      });
      const version = snapshot.booking.version;
      const previous = inputs.state.get(booking.booking_reference);
      const done = mode === "live" ? previous?.synced_version : previous?.dry_run_version;
      if (done && done >= version) continue;
      if (!options.reference && previous?.next_attempt_at && previous.next_attempt_at > nowIso) continue;

      summary.attempted += 1;
      const result = await pushOpsSnapshot({ fetcher: env.OPS, secret, snapshot, dryRun: mode === "dry_run", now });
      const base: OpsSyncStateRow = {
        booking_reference: booking.booking_reference,
        synced_version: previous?.synced_version ?? null,
        synced_at: previous?.synced_at ?? null,
        last_outcome: previous?.last_outcome ?? null,
        dry_run_version: previous?.dry_run_version ?? null,
        dry_run_outcome: previous?.dry_run_outcome ?? null,
        attempts: previous?.attempts ?? 0,
        last_error: null,
        last_attempt_at: nowIso,
        next_attempt_at: null,
      };

      if (result.ok) {
        summary.succeeded += 1;
        await saveSyncState(
          env,
          mode === "live"
            ? { ...base, synced_version: version, synced_at: nowIso, last_outcome: result.outcome, attempts: 0 }
            : { ...base, dry_run_version: version, dry_run_outcome: result.outcome, attempts: 0 },
        );
        console.info(
          JSON.stringify({ ops_sync: true, mode, reference: booking.booking_reference, version, outcome: result.outcome }),
        );
      } else {
        summary.failed += 1;
        const attempts = base.attempts + 1;
        await saveSyncState(env, {
          ...base,
          attempts,
          last_error: result.error,
          next_attempt_at: new Date(now.getTime() + opsBackoffMinutes(attempts) * 60_000).toISOString(),
        });
        console.error(
          JSON.stringify({
            ops_sync: true,
            mode,
            reference: booking.booking_reference,
            failed: true,
            status: result.status,
            error: result.error,
            attempts,
          }),
        );
      }
    }
    return summary;
  } catch (err) {
    console.error(JSON.stringify({ ops_sync: true, unhandled: true, error: err instanceof Error ? err.message.slice(0, 200) : "unknown" }));
    return { ...summary, skipped: "error" };
  }
}
