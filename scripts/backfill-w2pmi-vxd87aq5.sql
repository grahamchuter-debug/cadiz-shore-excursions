UPDATE bookings SET
  cancellation_deadline_at = '2027-02-04T06:00:00.000Z',
  cancellation_deadline_local = '2027-02-04T07:00',
  cancellation_deadline_timezone = 'Europe/Madrid',
  cancellation_policy_json = '{"kind":"hours_before_reference","hours":48,"reference":"ship_arrival","timeZone":"Europe/Madrid","customerParagraph":"You can cancel for a full refund until 48 hours before the ship''s published arrival. After that, the payment is not refunded, unless we cannot provide the excursion.","supplierBufferNote":"Do not wait for the customer''s 48-hour cancellation deadline. Place with No Frills promptly; the customer window is a buffer against the supplier deadline."}',
  cancellation_reference_local = '2027-02-06T07:00',
  cancellation_display_label = 'Free cancellation until Thursday, 4 February 2027 at 07:00 CET',
  internal_test = 1,
  supplier_cost_cents = 6250,
  stripe_reconciliation_status = 'pending',
  stripe_payout_status = 'pending',
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE booking_reference = 'W2PMI-VXD87AQ5';
