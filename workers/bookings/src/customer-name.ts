import type { BookingRow } from "./db";

/**
 * Lead passenger name exactly as the customer typed it at checkout.
 *
 * Before the fulfilment fix, the Stripe webhook overwrote `customer_name` with the
 * cardholder name (sometimes an empty string). The checkout form value has always been
 * kept in `payload_json.customer.name`, so read that first and fall back to the column.
 */
export function enteredCustomerName(booking: Pick<BookingRow, "customer_name" | "payload_json">): string {
  const fromPayload = payloadCustomerName(booking.payload_json);
  if (fromPayload) return fromPayload;
  return booking.customer_name?.trim() ?? "";
}

/**
 * Name currently on the booking row when it differs from what the customer typed
 * (for affected legacy bookings this is the Stripe cardholder name). Null when identical or empty.
 */
export function paymentRecordNameIfDifferent(
  booking: Pick<BookingRow, "customer_name" | "payload_json">,
): string | null {
  const stored = booking.customer_name?.trim() ?? "";
  if (!stored) return null;
  return stored === enteredCustomerName(booking) ? null : stored;
}

function payloadCustomerName(payloadJson: string | null | undefined): string {
  if (!payloadJson) return "";
  try {
    const parsed = JSON.parse(payloadJson) as { customer?: { name?: unknown } } | null;
    const name = parsed?.customer?.name;
    return typeof name === "string" ? name.trim() : "";
  } catch {
    return "";
  }
}

/** Booking row with `customer_name` set to the entered name — for customer-facing emails and ops views. */
export function withEnteredCustomerName<T extends Pick<BookingRow, "customer_name" | "payload_json">>(booking: T): T {
  const name = enteredCustomerName(booking);
  return name ? { ...booking, customer_name: name } : booking;
}
