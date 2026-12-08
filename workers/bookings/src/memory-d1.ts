/**
 * Minimal in-memory D1 stand-in for Worker unit tests.
 * Not used in wrangler/local D1.
 */
import type { BookingRow, EmailOutboxRow } from "./db";
import type { OperatorActionTokenRow, OperatorAuditRow } from "./operator-tokens";
import type { OpsSyncStateRow } from "./ops-sync";

type EventRow = {
  event_id: string;
  event_type: string;
  booking_reference: string | null;
  processed_at: string;
};

type Bound = { sql: string; values: unknown[] };

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createMemoryD1(): D1Database {
  const bookings = new Map<string, BookingRow>();
  const events = new Map<string, EventRow>();
  const outbox = new Map<string, EmailOutboxRow>();
  const operatorTokens = new Map<string, OperatorActionTokenRow>();
  const operatorAudit = new Map<string, OperatorAuditRow>();
  const opsSyncState = new Map<string, OpsSyncStateRow>();

  function allBookings(): BookingRow[] {
    return [...bookings.values()].map((row) => withPassengerDefaults(row));
  }

  function withPassengerDefaults(row: BookingRow): BookingRow {
    return {
      ...row,
      passengers_encrypted: row.passengers_encrypted ?? null,
      passengers_count: row.passengers_count ?? 0,
      passengers_redacted_at: row.passengers_redacted_at ?? null,
      cancellation_deadline_at: row.cancellation_deadline_at ?? null,
      cancellation_deadline_local: row.cancellation_deadline_local ?? null,
      cancellation_deadline_timezone: row.cancellation_deadline_timezone ?? null,
      cancellation_policy_json: row.cancellation_policy_json ?? null,
      cancellation_reference_local: row.cancellation_reference_local ?? null,
      cancellation_display_label: row.cancellation_display_label ?? null,
      stripe_charge_id: row.stripe_charge_id ?? null,
      stripe_balance_transaction_id: row.stripe_balance_transaction_id ?? null,
      stripe_gross_cents: row.stripe_gross_cents ?? null,
      stripe_fee_cents: row.stripe_fee_cents ?? null,
      stripe_net_cents: row.stripe_net_cents ?? null,
      stripe_fx_currency: row.stripe_fx_currency ?? null,
      stripe_available_on: row.stripe_available_on ?? null,
      stripe_payout_status: row.stripe_payout_status ?? null,
      stripe_reconciliation_status: row.stripe_reconciliation_status ?? null,
      stripe_reconciled_at: row.stripe_reconciled_at ?? null,
      stripe_reconciliation_error: row.stripe_reconciliation_error ?? null,
      supplier_cost_cents: row.supplier_cost_cents ?? null,
      contribution_cents: row.contribution_cents ?? null,
      internal_test: row.internal_test ?? 0,
    };
  }

  const db = {
    prepare(sql: string) {
      const bound: Bound = { sql, values: [] };
      const stmt = {
        bind(...values: unknown[]) {
          bound.values = values;
          return stmt;
        },
        async first<T>() {
          return (runQuery(bound, "first") as T | null) ?? null;
        },
        async run() {
          const result = runQuery(bound, "run") as { changes?: number } | null;
          return { success: true, meta: { changes: result?.changes ?? 1 } };
        },
        async all<T>() {
          const result = runQuery(bound, "all");
          return { results: (result as T[]) ?? [], success: true };
        },
      };
      return stmt;
    },
  };

  function runQuery(bound: Bound, kind: "first" | "run" | "all"): unknown {
    const sql = bound.sql.replace(/\s+/g, " ").trim();
    const v = bound.values;

    if (sql.includes("FROM bookings b WHERE b.status NOT IN")) {
      const excluded = new Set(["payment_failed", "payment_pending", "draft"]);
      return allBookings()
        .filter((item) => !excluded.has(item.status))
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((item) => ({ ...clone(item), passengers_encrypted: undefined }));
    }
    if (sql.includes("FROM operator_audit_log WHERE action_type = 'confirm' AND result = 'confirmed'")) {
      return [...operatorAudit.values()]
        .filter((item) => item.action_type === "confirm" && item.result === "confirmed")
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((item) => ({ booking_reference: item.booking_reference, actor: item.actor, created_at: item.created_at }));
    }
    if (sql.includes("FROM email_outbox WHERE kind = 'customer_confirmed' AND sent_at IS NOT NULL")) {
      return [...outbox.values()]
        .filter((item) => item.kind === "customer_confirmed" && item.sent_at)
        .map((item) => ({ booking_reference: item.booking_reference, sent_at: item.sent_at }));
    }
    if (sql === "SELECT * FROM ops_sync_state") {
      return [...opsSyncState.values()].map((item) => clone(item));
    }
    if (sql.startsWith("INSERT INTO ops_sync_state")) {
      const row: OpsSyncStateRow = {
        booking_reference: String(v[0]),
        synced_version: (v[1] as string | null) ?? null,
        synced_at: (v[2] as string | null) ?? null,
        last_outcome: (v[3] as string | null) ?? null,
        dry_run_version: (v[4] as string | null) ?? null,
        dry_run_outcome: (v[5] as string | null) ?? null,
        attempts: Number(v[6] ?? 0),
        last_error: (v[7] as string | null) ?? null,
        last_attempt_at: (v[8] as string | null) ?? null,
        next_attempt_at: (v[9] as string | null) ?? null,
      };
      opsSyncState.set(row.booking_reference, row);
      return { changes: 1 };
    }

    if (sql.startsWith("INSERT INTO bookings")) {
      // 32 = encrypted passengers; 55 = cancellation + Stripe finance columns.
      const hasFinanceCols = v.length >= 55;
      const hasPassengerCols = v.length >= 32;
      const row: BookingRow = {
        id: String(v[0]),
        booking_reference: String(v[1]),
        booking_session_id: String(v[2]),
        destination_id: String(v[3]),
        product_id: String(v[4]),
        product_name: String(v[5]),
        cruise_date: String(v[6]),
        ship_name: String(v[7]),
        ship_slug: (v[8] as string | null) ?? null,
        guest_count: Number(v[9]),
        adults: Number(v[10]),
        children: Number(v[11]),
        infants: Number(v[12]),
        unit_amount_cents: Number(v[13]),
        amount_total_cents: Number(v[14]),
        currency: String(v[15]),
        customer_name: String(v[16]),
        customer_email: String(v[17]),
        customer_phone: String(v[18]),
        operational_notes: (v[19] as string | null) ?? null,
        status: v[20] as BookingRow["status"],
        payment_status: v[21] as BookingRow["payment_status"],
        stripe_checkout_session_id: (v[22] as string | null) ?? null,
        stripe_payment_intent_id: (v[23] as string | null) ?? null,
        stripe_refund_id: (v[24] as string | null) ?? null,
        idempotency_key: String(v[25]),
        payload_json: String(v[26]),
        passengers_encrypted: hasPassengerCols ? ((v[27] as string | null) ?? null) : null,
        passengers_count: hasPassengerCols ? Number(v[28] ?? 0) : 0,
        passengers_redacted_at: hasPassengerCols ? ((v[29] as string | null) ?? null) : null,
        cancellation_deadline_at: hasFinanceCols ? ((v[30] as string | null) ?? null) : null,
        cancellation_deadline_local: hasFinanceCols ? ((v[31] as string | null) ?? null) : null,
        cancellation_deadline_timezone: hasFinanceCols ? ((v[32] as string | null) ?? null) : null,
        cancellation_policy_json: hasFinanceCols ? ((v[33] as string | null) ?? null) : null,
        cancellation_reference_local: hasFinanceCols ? ((v[34] as string | null) ?? null) : null,
        cancellation_display_label: hasFinanceCols ? ((v[35] as string | null) ?? null) : null,
        stripe_charge_id: hasFinanceCols ? ((v[36] as string | null) ?? null) : null,
        stripe_balance_transaction_id: hasFinanceCols ? ((v[37] as string | null) ?? null) : null,
        stripe_gross_cents: hasFinanceCols ? ((v[38] as number | null) ?? null) : null,
        stripe_fee_cents: hasFinanceCols ? ((v[39] as number | null) ?? null) : null,
        stripe_net_cents: hasFinanceCols ? ((v[40] as number | null) ?? null) : null,
        stripe_fx_currency: hasFinanceCols ? ((v[41] as string | null) ?? null) : null,
        stripe_available_on: hasFinanceCols ? ((v[42] as string | null) ?? null) : null,
        stripe_payout_status: hasFinanceCols ? ((v[43] as string | null) ?? null) : null,
        stripe_reconciliation_status: hasFinanceCols ? ((v[44] as string | null) ?? null) : null,
        stripe_reconciled_at: hasFinanceCols ? ((v[45] as string | null) ?? null) : null,
        stripe_reconciliation_error: hasFinanceCols ? ((v[46] as string | null) ?? null) : null,
        supplier_cost_cents: hasFinanceCols ? ((v[47] as number | null) ?? null) : null,
        contribution_cents: hasFinanceCols ? ((v[48] as number | null) ?? null) : null,
        internal_test: hasFinanceCols ? Number(v[49] ?? 0) : 0,
        created_at: String(hasFinanceCols ? v[50] : hasPassengerCols ? v[30] : v[27]),
        updated_at: String(hasFinanceCols ? v[51] : hasPassengerCols ? v[31] : v[28]),
      };
      if ([...bookings.values()].some((item) => item.idempotency_key === row.idempotency_key)) {
        throw new Error("UNIQUE constraint failed: idempotency_key");
      }
      bookings.set(row.booking_reference, row);
      return null;
    }

    if (sql.includes("FROM bookings WHERE idempotency_key")) {
      const found = allBookings().find((item) => item.idempotency_key === v[0]);
      return found ? clone(found) : null;
    }
    if (sql.includes("FROM bookings WHERE booking_reference")) {
      const found = bookings.get(String(v[0]));
      return found ? clone(withPassengerDefaults(found)) : null;
    }
    if (sql.includes("FROM bookings WHERE stripe_checkout_session_id")) {
      const found = allBookings().find((item) => item.stripe_checkout_session_id === v[0]);
      return found ? clone(found) : null;
    }
    if (sql.includes("FROM bookings WHERE stripe_payment_intent_id")) {
      const found = allBookings().find((item) => item.stripe_payment_intent_id === v[0]);
      return found ? clone(found) : null;
    }
    if (sql.includes("FROM bookings WHERE booking_session_id")) {
      const found = allBookings()
        .filter((item) => item.booking_session_id === v[0])
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      return found ? clone(found) : null;
    }

    if (
      sql.startsWith("UPDATE bookings") &&
      sql.includes("passengers_encrypted = NULL") &&
      sql.includes("passengers_redacted_at")
    ) {
      const redactedAt = String(v[0]);
      const ref = String(v[1]);
      const row = bookings.get(ref);
      if (row && row.passengers_encrypted != null) {
        row.passengers_encrypted = null;
        row.passengers_count = 0;
        row.passengers_redacted_at = redactedAt;
        return { changes: 1 };
      }
      return { changes: 0 };
    }

    if (sql.startsWith("UPDATE bookings") && sql.includes("stripe_checkout_session_id")) {
      const sessionId = String(v[0]);
      const paymentIntentId = v[1] as string | null;
      const now = String(v[2]);
      const ref = String(v[3]);
      const row = bookings.get(ref);
      if (row) {
        row.stripe_checkout_session_id = sessionId;
        if (paymentIntentId) row.stripe_payment_intent_id = paymentIntentId;
        row.updated_at = now;
      }
      return null;
    }

    if (sql.startsWith("UPDATE bookings") && sql.includes("idempotency_key = ?")) {
      const abandonedKey = String(v[0]);
      const now = String(v[1]);
      const ref = String(v[2]);
      const row = bookings.get(ref);
      if (row) {
        row.status = "payment_failed";
        row.payment_status = "failed";
        row.idempotency_key = abandonedKey;
        row.updated_at = now;
      }
      return null;
    }

    if (sql.startsWith("UPDATE bookings") && sql.includes("cancellation_deadline_at = ?")) {
      const row = bookings.get(String(v[7]));
      if (row) {
        row.cancellation_deadline_at = (v[0] as string | null) ?? null;
        row.cancellation_deadline_local = (v[1] as string | null) ?? null;
        row.cancellation_deadline_timezone = (v[2] as string | null) ?? null;
        row.cancellation_policy_json = (v[3] as string | null) ?? null;
        row.cancellation_reference_local = (v[4] as string | null) ?? null;
        row.cancellation_display_label = (v[5] as string | null) ?? null;
        row.updated_at = String(v[6]);
      }
      return null;
    }

    if (sql.startsWith("UPDATE bookings") && sql.includes("stripe_reconciliation_status = ?")) {
      const row = bookings.get(String(v[14]));
      if (row) {
        if (v[0] != null) row.stripe_charge_id = String(v[0]);
        if (v[1] != null) row.stripe_balance_transaction_id = String(v[1]);
        if (v[2] != null) row.stripe_gross_cents = Number(v[2]);
        if (v[3] != null) row.stripe_fee_cents = Number(v[3]);
        if (v[4] != null) row.stripe_net_cents = Number(v[4]);
        if (v[5] != null) row.stripe_fx_currency = String(v[5]);
        if (v[6] != null) row.stripe_available_on = String(v[6]);
        if (v[7] != null) row.stripe_payout_status = String(v[7]);
        row.stripe_reconciliation_status = String(v[8]);
        row.stripe_reconciled_at = (v[9] as string | null) ?? null;
        row.stripe_reconciliation_error = (v[10] as string | null) ?? null;
        if (v[11] != null) row.supplier_cost_cents = Number(v[11]);
        if (v[12] != null) row.contribution_cents = Number(v[12]);
        row.updated_at = String(v[13]);
      }
      return null;
    }

    if (sql.includes("FROM bookings") && sql.includes("stripe_reconciliation_status")) {
      return allBookings()
        .filter(
          (item) =>
            item.payment_status === "paid" &&
            (item.stripe_reconciliation_status == null ||
              item.stripe_reconciliation_status === "pending" ||
              item.stripe_reconciliation_status === "failed"),
        )
        .sort((a, b) => a.updated_at.localeCompare(b.updated_at))
        .slice(0, Number(v[0] ?? 25))
        .map((item) => ({ booking_reference: item.booking_reference }));
    }

    if (sql.startsWith("UPDATE bookings") && sql.includes("SET status = ?")) {
      if (sql.includes("customer_name")) throw new Error(`Unexpected customer_name write: ${sql}`);
      const ref = String(v[7]);
      const row = bookings.get(ref);
      if (row) {
        // Mirrors COALESCE(?, col) and COALESCE(NULLIF(?, ''), col) exactly.
        row.status = v[0] as BookingRow["status"];
        row.payment_status = v[1] as BookingRow["payment_status"];
        if (v[2] != null) row.stripe_payment_intent_id = String(v[2]);
        if (v[3] != null) row.stripe_refund_id = String(v[3]);
        if (v[4] != null && v[4] !== "") row.customer_phone = String(v[4]);
        if (v[5] != null && v[5] !== "") row.customer_email = String(v[5]);
        row.updated_at = String(v[6]);
      }
      return null;
    }

    if (sql.startsWith("INSERT INTO processed_events")) {
      const eventId = String(v[0]);
      if (events.has(eventId)) throw new Error("UNIQUE constraint failed: event_id");
      events.set(eventId, {
        event_id: eventId,
        event_type: String(v[1]),
        booking_reference: (v[2] as string | null) ?? null,
        processed_at: String(v[3]),
      });
      return null;
    }

    if (sql.includes("FROM processed_events WHERE event_id")) {
      const found = events.get(String(v[0]));
      return found ? { event_id: found.event_id } : null;
    }

    if (sql.startsWith("INSERT INTO email_outbox")) {
      const row: EmailOutboxRow = {
        id: String(v[0]),
        booking_reference: String(v[1]),
        kind: v[2] as EmailOutboxRow["kind"],
        status: "pending",
        attempts: 0,
        last_error: null,
        payload_json: String(v[3]),
        created_at: String(v[4]),
        updated_at: String(v[5]),
        sent_at: null,
        last_attempted_at: null,
        provider_message_id: null,
      };
      const duplicate = [...outbox.values()].some(
        (item) => item.booking_reference === row.booking_reference && item.kind === row.kind,
      );
      if (duplicate) throw new Error("UNIQUE constraint failed: email_outbox booking_reference+kind");
      outbox.set(row.id, row);
      return { changes: 1 };
    }

    if (sql.startsWith("UPDATE email_outbox") && sql.includes("SET status = 'processing'")) {
      const id = String(v[2]);
      const row = outbox.get(id);
      if (!row || (row.status !== "pending" && row.status !== "failed")) return { changes: 0 };
      row.status = "processing";
      row.last_attempted_at = String(v[0]);
      row.updated_at = String(v[1]);
      row.attempts += 1;
      row.last_error = null;
      return { changes: 1 };
    }

    if (sql.startsWith("UPDATE email_outbox") && sql.includes("SET status = 'sent'")) {
      const id = String(v[3]);
      const row = outbox.get(id);
      if (!row || row.status !== "processing") return { changes: 0 };
      row.status = "sent";
      row.sent_at = String(v[0]);
      row.updated_at = String(v[1]);
      if (v[2]) row.provider_message_id = String(v[2]);
      row.last_error = null;
      return { changes: 1 };
    }

    if (sql.startsWith("UPDATE email_outbox") && sql.includes("SET status = 'failed'")) {
      const id = String(v[3]);
      const row = outbox.get(id);
      if (!row || (row.status !== "processing" && row.status !== "pending")) return { changes: 0 };
      row.status = "failed";
      row.last_error = String(v[0]);
      row.updated_at = String(v[1]);
      row.last_attempted_at = row.last_attempted_at ?? String(v[2]);
      return { changes: 1 };
    }

    if (sql.includes("FROM email_outbox") && sql.includes("COUNT(*)")) {
      const ref = String(v[0]);
      const kind = v.length > 1 ? String(v[1]) : null;
      const n = [...outbox.values()].filter(
        (item) => item.booking_reference === ref && (!kind || item.kind === kind),
      ).length;
      return { n };
    }

    if (sql.includes("FROM email_outbox") && sql.includes("booking_reference = ?") && sql.includes("status IN")) {
      return [...outbox.values()]
        .filter((item) => item.booking_reference === String(v[0]) && (item.status === "pending" || item.status === "failed"))
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((item) => clone(item));
    }

    if (sql.includes("FROM email_outbox") && sql.includes("status IN")) {
      return [...outbox.values()]
        .filter((item) => item.status === "pending" || item.status === "failed")
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .slice(0, 50)
        .map((item) => clone(item));
    }

    if (sql.startsWith("INSERT INTO operator_action_tokens")) {
      const row: OperatorActionTokenRow = {
        id: String(v[0]),
        booking_reference: String(v[1]),
        token_hash: String(v[2]),
        expires_at: String(v[3]),
        consumed_at: null,
        created_at: String(v[4]),
      };
      if ([...operatorTokens.values()].some((item) => item.token_hash === row.token_hash)) {
        throw new Error("UNIQUE constraint failed: token_hash");
      }
      operatorTokens.set(row.id, row);
      return null;
    }

    if (sql.includes("FROM operator_action_tokens WHERE token_hash")) {
      const found = [...operatorTokens.values()].find((item) => item.token_hash === String(v[0]));
      return found ? clone(found) : null;
    }

    if (sql.startsWith("UPDATE operator_action_tokens") && sql.includes("consumed_at")) {
      const now = String(v[0]);
      const id = String(v[1]);
      const row = operatorTokens.get(id);
      if (row && !row.consumed_at) {
        row.consumed_at = now;
        return { changes: 1 };
      }
      return { changes: 0 };
    }

    if (sql.startsWith("INSERT INTO operator_audit_log")) {
      const row: OperatorAuditRow = {
        id: String(v[0]),
        booking_reference: String(v[1]),
        action_type: String(v[2]),
        result: String(v[3]),
        source: String(v[4]),
        token_id: (v[5] as string | null) ?? null,
        detail: (v[6] as string | null) ?? null,
        created_at: String(v[7]),
        actor: (v[8] as string | null) ?? null,
      };
      operatorAudit.set(row.id, row);
      return null;
    }

    if (sql.includes("FROM operator_audit_log WHERE booking_reference")) {
      return [...operatorAudit.values()]
        .filter((item) => item.booking_reference === String(v[0]))
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, Number(v[1] ?? 25))
        .map((item) => clone(item));
    }

    if (sql.includes("FROM bookings") && sql.includes("WHERE status NOT IN")) {
      const excluded = new Set(["payment_failed", "payment_pending", "draft"]);
      return allBookings()
        .filter((item) => !excluded.has(item.status))
        .sort((a, b) => a.cruise_date.localeCompare(b.cruise_date) || a.created_at.localeCompare(b.created_at))
        .slice(0, Number(v[0] ?? 500))
        .map((item) => ({
          booking_reference: item.booking_reference,
          product_id: item.product_id,
          product_name: item.product_name,
          cruise_date: item.cruise_date,
          ship_name: item.ship_name,
          customer_name: item.customer_name,
          customer_email: item.customer_email,
          customer_phone: item.customer_phone,
          payload_json: item.payload_json,
          guest_count: item.guest_count,
          amount_total_cents: item.amount_total_cents,
          currency: item.currency,
          status: item.status,
          payment_status: item.payment_status,
          passengers_count: item.passengers_count,
          created_at: item.created_at,
        }));
    }

    throw new Error(`Unhandled test SQL (${kind}): ${sql}`);
  }

  return db as unknown as D1Database;
}
