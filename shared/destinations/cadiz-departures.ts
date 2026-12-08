import type { BookingCruiseContext, BookableProductConfig } from "../world-booking/types";
import schedule from "../../src/data/imported-schedules/cadiz.json";

/**
 * Seville On Your Own (SEG EUCZSEVSHUTTLE) is about 8 hours, shortened to about
 * 7 on a shorter call, and returns at least 1 hour before the ship sails.
 * A published same-day window must cover that 7 hours plus the 1-hour buffer.
 * Overnight calls with a published arrival stay in port the next day, so the
 * same-day clock is not required.
 */
export const SEVILLE_SHUTTLE_MIN_PORT_MINUTES = 8 * 60;

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

type ScheduleCall = {
  date: string;
  ship: string;
  arrival?: string;
  departure?: string;
  notes?: string;
};

const CALLS = schedule as ScheduleCall[];

export function slugifyShipName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ship";
}

export function clockToMinutes(value: string | null | undefined): number | null {
  const match = CLOCK.exec((value ?? "").trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function callFitsSevilleShuttle(call: {
  arrival?: string | null;
  departure?: string | null;
  notes?: string | null;
}): boolean {
  const notes = call.notes ?? "";
  const arrival = clockToMinutes(call.arrival);
  if (/overnight|next-day/i.test(notes)) return arrival != null;
  const departure = clockToMinutes(call.departure);
  if (arrival == null || departure == null || departure <= arrival) return false;
  return departure - arrival >= SEVILLE_SHUTTLE_MIN_PORT_MINUTES;
}

export function findPublishedCall(date: string, shipName: string, shipSlug: string): ScheduleCall | undefined {
  const name = shipName.trim().toLowerCase();
  const slug = shipSlug.trim().toLowerCase();
  return CALLS.find((call) => {
    if (call.date !== date) return false;
    const callSlug = slugifyShipName(call.ship);
    return call.ship.trim().toLowerCase() === name || callSlug === slug || callSlug === name;
  });
}

/**
 * Supplier departures checked by hand. The excursion start is not the ship's
 * sailing time. Only listed calls carry a customer-facing departure time.
 */
export type VerifiedSupplierDeparture = {
  date: string;
  shipName: string;
  shipSlug: string;
  /** Local excursion start, 24-hour HH:MM. */
  departureTime: string;
  supplier: "SEG";
  supplierProductCode: string;
  availability: "manually_verified";
  verifiedBy: string;
};

export const VERIFIED_SUPPLIER_DEPARTURES: readonly VerifiedSupplierDeparture[] = [
  {
    date: "2026-12-30",
    shipName: "MSC Magnifica",
    shipSlug: "msc-magnifica",
    departureTime: "10:30",
    supplier: "SEG",
    supplierProductCode: "EUCZSEVSHUTTLE",
    availability: "manually_verified",
    verifiedBy: "Graham",
  },
];

export function findVerifiedSupplierDeparture(
  date: string,
  shipName: string,
  shipSlug: string,
): VerifiedSupplierDeparture | undefined {
  const name = shipName.trim().toLowerCase();
  const slug = shipSlug.trim().toLowerCase();
  return VERIFIED_SUPPLIER_DEPARTURES.find((item) => {
    if (item.date !== date) return false;
    return item.shipName.toLowerCase() === name || item.shipSlug === slug || item.shipSlug === name;
  });
}

/** Customer and ops label, for example "10:30 local time". */
export function excursionDepartureLabel(date: string, shipName: string, shipSlug: string): string | null {
  const found = findVerifiedSupplierDeparture(date, shipName, shipSlug);
  return found ? `${found.departureTime} local time` : null;
}

export const UNVERIFIED_DEPARTURE_MESSAGE =
  "This excursion can only be booked for a published ship call with enough time for the Seville day, including the return before your ship sails. This departure is not open to book online.";

export function verifiedDepartureError(
  product: Pick<BookableProductConfig, "requiresVerifiedDeparture">,
  cruise: Pick<BookingCruiseContext, "date" | "shipName" | "shipSlug" | "isCustomShip">,
): string | null {
  if (!product.requiresVerifiedDeparture) return null;
  if (cruise.isCustomShip || cruise.shipSlug === "not-listed") return UNVERIFIED_DEPARTURE_MESSAGE;
  const call = findPublishedCall(cruise.date, cruise.shipName, cruise.shipSlug);
  if (!call || !callFitsSevilleShuttle(call)) return UNVERIFIED_DEPARTURE_MESSAGE;
  return null;
}
