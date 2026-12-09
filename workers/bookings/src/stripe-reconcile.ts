/**
 * Stores actual Stripe balance-transaction finance on a booking.
 * Never estimates fees — only records what Stripe returns. When the
 * balance transaction is not ready yet, marks reconciliation pending so
 * the existing cron / webhook retry path can try again.
 */
import type Stripe from "stripe";
import type { BookingRow } from "./db";
import { getBookingByReference } from "./db";
import { createStripe } from "./stripe";

export type StripeFinancePatch = {
  stripe_charge_id: string | null;
  stripe_balance_transaction_id: string | null;
  stripe_gross_cents: number | null;
  stripe_fee_cents: number | null;
  stripe_net_cents: number | null;
  stripe_fx_currency: string | null;
  stripe_available_on: string | null;
  stripe_payout_status: string | null;
  stripe_reconciliation_status: "pending" | "reconciled" | "failed";
  stripe_reconciled_at: string | null;
  stripe_reconciliation_error: string | null;
  supplier_cost_cents: number | null;
  contribution_cents: number | null;
};

function unixDateUtc(seconds: number): string {
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}

function payoutStatusFromBalance(txn: Stripe.BalanceTransaction): string {
  // available_on is when funds become available to pay out; status is the BT status.
  if (txn.status === "available") return "available";
  if (txn.status === "pending") return "pending";
  return txn.status || "unknown";
}

export function contributionAfterFees(input: {
  netCents: number | null;
  supplierCostCents: number | null;
}): number | null {
  if (input.netCents == null || input.supplierCostCents == null) return null;
  return input.netCents - input.supplierCostCents;
}

/**
 * A reservation keeps the supplier cost written at checkout.
 * A later catalogue or live price is used only when the row has no snapshot.
 */
export function supplierCostSnapshot(
  storedCents: number | null | undefined,
  catalogueFallbackCents: number | null,
): number | null {
  if (storedCents != null && Number.isFinite(storedCents)) return storedCents;
  return catalogueFallbackCents;
}

export function expectedSupplierCostCents(booking: Pick<BookingRow, "adults" | "children" | "guest_count" | "product_id">, perPayingGuestCents: number | null | undefined): number | null {
  if (perPayingGuestCents == null || !Number.isFinite(perPayingGuestCents)) return null;
  // Paying guests for flat/adult-priced products: adults + children when children are charged.
  // Infants are free on current products. Prefer adults when set, else guest_count.
  const paying = booking.adults > 0 || booking.children > 0 ? booking.adults + booking.children : booking.guest_count;
  return Math.round(perPayingGuestCents) * Math.max(paying, 0);
}

export async function updateBookingStripeFinance(
  env: { DB: D1Database },
  bookingReference: string,
  patch: StripeFinancePatch,
): Promise<void> {
  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE bookings
     SET stripe_charge_id = COALESCE(?, stripe_charge_id),
         stripe_balance_transaction_id = COALESCE(?, stripe_balance_transaction_id),
         stripe_gross_cents = COALESCE(?, stripe_gross_cents),
         stripe_fee_cents = COALESCE(?, stripe_fee_cents),
         stripe_net_cents = COALESCE(?, stripe_net_cents),
         stripe_fx_currency = COALESCE(?, stripe_fx_currency),
         stripe_available_on = COALESCE(?, stripe_available_on),
         stripe_payout_status = COALESCE(?, stripe_payout_status),
         stripe_reconciliation_status = ?,
         stripe_reconciled_at = ?,
         stripe_reconciliation_error = ?,
         supplier_cost_cents = COALESCE(?, supplier_cost_cents),
         contribution_cents = COALESCE(?, contribution_cents),
         updated_at = ?
     WHERE booking_reference = ?`,
  )
    .bind(
      patch.stripe_charge_id,
      patch.stripe_balance_transaction_id,
      patch.stripe_gross_cents,
      patch.stripe_fee_cents,
      patch.stripe_net_cents,
      patch.stripe_fx_currency,
      patch.stripe_available_on,
      patch.stripe_payout_status,
      patch.stripe_reconciliation_status,
      patch.stripe_reconciled_at,
      patch.stripe_reconciliation_error,
      patch.supplier_cost_cents,
      patch.contribution_cents,
      now,
      bookingReference,
    )
    .run();
}

async function loadBalanceTransaction(
  stripe: Stripe,
  charge: Stripe.Charge,
): Promise<Stripe.BalanceTransaction | null> {
  const raw = charge.balance_transaction;
  if (!raw) return null;
  if (typeof raw !== "string") return raw;
  return stripe.balanceTransactions.retrieve(raw);
}

export async function reconcileBookingStripeFinance(
  env: { DB: D1Database; STRIPE_SECRET_KEY?: string; PAYMENTS_MODE?: string },
  booking: BookingRow,
  options?: { supplierCostCents?: number | null },
): Promise<StripeFinancePatch> {
  const supplierCost = options?.supplierCostCents ?? booking.supplier_cost_cents ?? null;
  if (!booking.stripe_payment_intent_id) {
    const failed: StripeFinancePatch = {
      stripe_charge_id: null,
      stripe_balance_transaction_id: null,
      stripe_gross_cents: null,
      stripe_fee_cents: null,
      stripe_net_cents: null,
      stripe_fx_currency: null,
      stripe_available_on: null,
      stripe_payout_status: null,
      stripe_reconciliation_status: "failed",
      stripe_reconciled_at: null,
      stripe_reconciliation_error: "missing_payment_intent",
      supplier_cost_cents: supplierCost,
      contribution_cents: null,
    };
    await updateBookingStripeFinance(env, booking.booking_reference, failed);
    return failed;
  }

  try {
    const stripe = createStripe(env);
    const intent = await stripe.paymentIntents.retrieve(booking.stripe_payment_intent_id, {
      expand: ["latest_charge.balance_transaction"],
    });
    const charge =
      typeof intent.latest_charge === "string"
        ? await stripe.charges.retrieve(intent.latest_charge, { expand: ["balance_transaction"] })
        : intent.latest_charge;

    if (!charge || typeof charge === "string") {
      const pending: StripeFinancePatch = {
        stripe_charge_id: typeof intent.latest_charge === "string" ? intent.latest_charge : null,
        stripe_balance_transaction_id: null,
        stripe_gross_cents: null,
        stripe_fee_cents: null,
        stripe_net_cents: null,
        stripe_fx_currency: (intent.currency || booking.currency || "").toUpperCase() || null,
        stripe_available_on: null,
        stripe_payout_status: "pending",
        stripe_reconciliation_status: "pending",
        stripe_reconciled_at: null,
        stripe_reconciliation_error: "charge_not_ready",
        supplier_cost_cents: supplierCost,
        contribution_cents: null,
      };
      await updateBookingStripeFinance(env, booking.booking_reference, pending);
      return pending;
    }

    const balance = await loadBalanceTransaction(stripe, charge);
    if (!balance) {
      const pending: StripeFinancePatch = {
        stripe_charge_id: charge.id,
        stripe_balance_transaction_id: typeof charge.balance_transaction === "string" ? charge.balance_transaction : null,
        stripe_gross_cents: charge.amount,
        stripe_fee_cents: null,
        stripe_net_cents: null,
        stripe_fx_currency: (charge.currency || booking.currency).toUpperCase(),
        stripe_available_on: null,
        stripe_payout_status: "pending",
        stripe_reconciliation_status: "pending",
        stripe_reconciled_at: null,
        stripe_reconciliation_error: "balance_transaction_pending",
        supplier_cost_cents: supplierCost,
        contribution_cents: null,
      };
      await updateBookingStripeFinance(env, booking.booking_reference, pending);
      return pending;
    }

    const net = balance.net;
    const reconciled: StripeFinancePatch = {
      stripe_charge_id: charge.id,
      stripe_balance_transaction_id: balance.id,
      stripe_gross_cents: balance.amount,
      stripe_fee_cents: balance.fee,
      stripe_net_cents: net,
      stripe_fx_currency: balance.currency.toUpperCase(),
      stripe_available_on: unixDateUtc(balance.available_on),
      stripe_payout_status: payoutStatusFromBalance(balance),
      stripe_reconciliation_status: "reconciled",
      stripe_reconciled_at: new Date().toISOString(),
      stripe_reconciliation_error: null,
      supplier_cost_cents: supplierCost,
      contribution_cents: contributionAfterFees({ netCents: net, supplierCostCents: supplierCost }),
    };
    await updateBookingStripeFinance(env, booking.booking_reference, reconciled);
    return reconciled;
  } catch (err) {
    const failed: StripeFinancePatch = {
      stripe_charge_id: null,
      stripe_balance_transaction_id: null,
      stripe_gross_cents: null,
      stripe_fee_cents: null,
      stripe_net_cents: null,
      stripe_fx_currency: null,
      stripe_available_on: null,
      stripe_payout_status: null,
      stripe_reconciliation_status: "failed",
      stripe_reconciled_at: null,
      stripe_reconciliation_error: err instanceof Error ? err.name : "reconcile_failed",
      supplier_cost_cents: supplierCost,
      contribution_cents: null,
    };
    await updateBookingStripeFinance(env, booking.booking_reference, failed);
    return failed;
  }
}

export async function markStripeReconciliationPending(
  env: { DB: D1Database },
  bookingReference: string,
  supplierCostCents: number | null,
): Promise<void> {
  await updateBookingStripeFinance(env, bookingReference, {
    stripe_charge_id: null,
    stripe_balance_transaction_id: null,
    stripe_gross_cents: null,
    stripe_fee_cents: null,
    stripe_net_cents: null,
    stripe_fx_currency: null,
    stripe_available_on: null,
    stripe_payout_status: "pending",
    stripe_reconciliation_status: "pending",
    stripe_reconciled_at: null,
    stripe_reconciliation_error: null,
    supplier_cost_cents: supplierCostCents,
    contribution_cents: null,
  });
}

const MAX_RECONCILE_PER_RUN = 25;

export async function reconcilePendingStripeFinance(
  env: { DB: D1Database; STRIPE_SECRET_KEY?: string; PAYMENTS_MODE?: string },
): Promise<{ attempted: number; reconciled: number; pending: number; failed: number }> {
  const result = await env.DB.prepare(
    `SELECT booking_reference FROM bookings
     WHERE payment_status = 'paid'
       AND (stripe_reconciliation_status IS NULL
            OR stripe_reconciliation_status = 'pending'
            OR stripe_reconciliation_status = 'failed')
     ORDER BY updated_at ASC
     LIMIT ?`,
  )
    .bind(MAX_RECONCILE_PER_RUN)
    .all<{ booking_reference: string }>();

  let attempted = 0;
  let reconciled = 0;
  let pending = 0;
  let failed = 0;
  for (const row of result.results ?? []) {
    const booking = await getBookingByReference(env, row.booking_reference);
    if (!booking) continue;
    attempted += 1;
    const patch = await reconcileBookingStripeFinance(env, booking);
    if (patch.stripe_reconciliation_status === "reconciled") reconciled += 1;
    else if (patch.stripe_reconciliation_status === "pending") pending += 1;
    else failed += 1;
  }
  return { attempted, reconciled, pending, failed };
}
