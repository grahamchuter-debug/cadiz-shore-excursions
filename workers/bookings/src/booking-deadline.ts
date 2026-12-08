import { resolveCancellationReference } from "../../../shared/destinations/cancellation-reference";
import {
  computeCancellationDeadline,
  serializeCancellationPolicy,
  type CancellationCruiseInput,
  type CancellationDeadline,
} from "../../../shared/world-booking/cancellation";
import type { BookableProductConfig } from "../../../shared/world-booking/types";

export function deadlineFromProduct(
  product: BookableProductConfig,
  cruise: CancellationCruiseInput,
): CancellationDeadline | null {
  if (!product.cancellationPolicy) return null;
  return computeCancellationDeadline({
    policy: product.cancellationPolicy,
    cruise,
    resolveReference: (sailing, reference) => resolveCancellationReference(product, sailing, reference),
  });
}

export function deadlineColumns(deadline: CancellationDeadline | null): {
  cancellation_deadline_at: string | null;
  cancellation_deadline_local: string | null;
  cancellation_deadline_timezone: string | null;
  cancellation_policy_json: string | null;
  cancellation_reference_local: string | null;
  cancellation_display_label: string | null;
} {
  if (!deadline) {
    return {
      cancellation_deadline_at: null,
      cancellation_deadline_local: null,
      cancellation_deadline_timezone: null,
      cancellation_policy_json: null,
      cancellation_reference_local: null,
      cancellation_display_label: null,
    };
  }
  return {
    cancellation_deadline_at: deadline.deadlineAt,
    cancellation_deadline_local: deadline.deadlineLocal,
    cancellation_deadline_timezone: deadline.timeZone,
    cancellation_policy_json: serializeCancellationPolicy(deadline.policy),
    cancellation_reference_local: deadline.referenceLocal,
    cancellation_display_label: deadline.displayLabel,
  };
}

export function emptyStripeFinanceColumns(): {
  stripe_charge_id: null;
  stripe_balance_transaction_id: null;
  stripe_gross_cents: null;
  stripe_fee_cents: null;
  stripe_net_cents: null;
  stripe_fx_currency: null;
  stripe_available_on: null;
  stripe_payout_status: null;
  stripe_reconciliation_status: null;
  stripe_reconciled_at: null;
  stripe_reconciliation_error: null;
  supplier_cost_cents: null;
  contribution_cents: null;
} {
  return {
    stripe_charge_id: null,
    stripe_balance_transaction_id: null,
    stripe_gross_cents: null,
    stripe_fee_cents: null,
    stripe_net_cents: null,
    stripe_fx_currency: null,
    stripe_available_on: null,
    stripe_payout_status: null,
    stripe_reconciliation_status: null,
    stripe_reconciled_at: null,
    stripe_reconciliation_error: null,
    supplier_cost_cents: null,
    contribution_cents: null,
  };
}
