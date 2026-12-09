import type { CreateBookingRequestInput } from "../../../shared/world-booking/types";

/**
 * Structural check for booking request bodies. Runs before the shared business
 * validators, which assume correctly typed fields and would otherwise throw.
 */

const MAX_BODY_CHARS = 100_000;
const MAX_GUESTS_FIELD = 100;

type Shape = { ok: true; body: CreateBookingRequestInput } | { ok: false; field: string };

export type CheckoutInputResult =
  | Shape
  | { ok: false; field: "body"; tooLarge: true };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown, max: number, required = false): value is string {
  if (typeof value !== "string" || value.length > max) return false;
  return !required || value.trim().length > 0;
}

function isOptionalText(value: unknown, max: number): boolean {
  return value === undefined || value === null || isText(value, max);
}

function isGuestCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_GUESTS_FIELD;
}

export function checkCheckoutShape(raw: unknown): Shape {
  if (!isRecord(raw)) return { ok: false, field: "body" };

  if (!isText(raw.productId, 100, true)) return { ok: false, field: "productId" };
  if (!isText(raw.bookingSessionId, 200, true)) return { ok: false, field: "bookingSessionId" };

  const guests = raw.guests;
  if (!isRecord(guests)) return { ok: false, field: "guests" };
  for (const key of ["adults", "children", "infants"] as const) {
    if (!isGuestCount(guests[key])) return { ok: false, field: `guests.${key}` };
  }

  const customer = raw.customer;
  if (!isRecord(customer)) return { ok: false, field: "customer" };
  if (!isText(customer.name, 200)) return { ok: false, field: "customer.name" };
  if (!isText(customer.email, 254)) return { ok: false, field: "customer.email" };
  if (!isText(customer.phone, 50)) return { ok: false, field: "customer.phone" };
  if (!isOptionalText(customer.operationalNotes, 5000)) return { ok: false, field: "customer.operationalNotes" };

  const cruise = raw.cruise;
  if (!isRecord(cruise)) return { ok: false, field: "cruise" };
  if (!isText(cruise.date, 20)) return { ok: false, field: "cruise.date" };
  if (!isText(cruise.shipName, 200)) return { ok: false, field: "cruise.shipName" };
  if (!isText(cruise.shipSlug, 200)) return { ok: false, field: "cruise.shipSlug" };

  const passengers = raw.passengers;
  if (passengers !== undefined && passengers !== null) {
    if (!Array.isArray(passengers) || passengers.length > MAX_GUESTS_FIELD) return { ok: false, field: "passengers" };
    for (let i = 0; i < passengers.length; i += 1) {
      const p = passengers[i];
      if (!isRecord(p)) return { ok: false, field: `passengers.${i}` };
      if (!isText(p.fullName, 200)) return { ok: false, field: `passengers.${i}.fullName` };
      for (const key of ["passportNumber", "dateOfBirth", "nationality"] as const) {
        if (p[key] === undefined || p[key] === null || p[key] === "") {
          p[key] = "";
          continue;
        }
        if (!isText(p[key], 200)) return { ok: false, field: `passengers.${i}.${key}` };
      }
    }
  }

  const total = raw.clientDisplayedTotalCents;
  if (total !== undefined && total !== null && !(typeof total === "number" && Number.isInteger(total))) {
    return { ok: false, field: "clientDisplayedTotalCents" };
  }

  return { ok: true, body: raw as unknown as CreateBookingRequestInput };
}

export async function readCheckoutInput(request: Request): Promise<CheckoutInputResult> {
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, field: "body" };
  }
  if (text.length > MAX_BODY_CHARS) return { ok: false, field: "body", tooLarge: true };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, field: "body" };
  }
  return checkCheckoutShape(raw);
}

export function invalidCheckoutInputBody(result: Extract<CheckoutInputResult, { ok: false }>) {
  return {
    status: "tooLarge" in result ? 413 : 400,
    body: {
      ok: false as const,
      code: "INVALID_BODY",
      message: "Invalid booking request. No payment was taken.",
      field: result.field,
    },
  };
}
