-- Permanent customer cancellation deadline + Stripe balance-transaction finance.

ALTER TABLE bookings ADD COLUMN cancellation_deadline_at TEXT;
ALTER TABLE bookings ADD COLUMN cancellation_deadline_local TEXT;
ALTER TABLE bookings ADD COLUMN cancellation_deadline_timezone TEXT;
ALTER TABLE bookings ADD COLUMN cancellation_policy_json TEXT;
ALTER TABLE bookings ADD COLUMN cancellation_reference_local TEXT;
ALTER TABLE bookings ADD COLUMN cancellation_display_label TEXT;

ALTER TABLE bookings ADD COLUMN stripe_charge_id TEXT;
ALTER TABLE bookings ADD COLUMN stripe_balance_transaction_id TEXT;
ALTER TABLE bookings ADD COLUMN stripe_gross_cents INTEGER;
ALTER TABLE bookings ADD COLUMN stripe_fee_cents INTEGER;
ALTER TABLE bookings ADD COLUMN stripe_net_cents INTEGER;
ALTER TABLE bookings ADD COLUMN stripe_fx_currency TEXT;
ALTER TABLE bookings ADD COLUMN stripe_available_on TEXT;
ALTER TABLE bookings ADD COLUMN stripe_payout_status TEXT;
ALTER TABLE bookings ADD COLUMN stripe_reconciliation_status TEXT;
ALTER TABLE bookings ADD COLUMN stripe_reconciled_at TEXT;
ALTER TABLE bookings ADD COLUMN stripe_reconciliation_error TEXT;

ALTER TABLE bookings ADD COLUMN supplier_cost_cents INTEGER;
ALTER TABLE bookings ADD COLUMN contribution_cents INTEGER;

-- 1 = internal test / dress-rehearsal booking. Financial rows stay auditable;
-- commercial performance reporting must exclude these references.
ALTER TABLE bookings ADD COLUMN internal_test INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_bookings_stripe_reconcile
  ON bookings(stripe_reconciliation_status, updated_at);
