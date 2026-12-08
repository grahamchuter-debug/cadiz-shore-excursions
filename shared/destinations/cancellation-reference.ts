import { belfastCausewayStart } from "./belfast-departure-keys";
import { findVerifiedSupplierDeparture } from "./cadiz-departures";
import { palmaPublishedArrival } from "./palma-call-arrivals";
import {
  defaultReferenceClock,
  type CancellationCruiseInput,
  type CancellationReferenceKind,
} from "../world-booking/cancellation";
import type { BookableProductConfig } from "../world-booking/types";

/**
 * Resolves the local wall clock used by each product's cancellation policy.
 * Prefer the cruise payload clocks when present; otherwise use published
 * destination schedules / verified departure tables.
 */
export function resolveCancellationReference(
  product: Pick<BookableProductConfig, "id" | "destinationId">,
  cruise: CancellationCruiseInput,
  reference: Exclude<CancellationReferenceKind, "service_date_start">,
): string | null {
  const fromCruise = defaultReferenceClock(cruise, reference);
  if (fromCruise) return fromCruise;

  if (reference === "ship_arrival" && product.id === "soller-valldemossa") {
    const arrival = palmaPublishedArrival(cruise.date, cruise.shipName, cruise.shipSlug);
    return arrival ? `${cruise.date}T${arrival}` : null;
  }

  if (reference === "excursion_start") {
    if (product.id === "giants-causeway-from-belfast-cruise-port") {
      const start = belfastCausewayStart(cruise.date, cruise.shipName, cruise.shipSlug);
      return start ? `${cruise.date}T${start}` : null;
    }
    const verified = findVerifiedSupplierDeparture(cruise.date, cruise.shipName, cruise.shipSlug);
    if (verified) return `${cruise.date}T${verified.departureTime}`;
  }

  return null;
}
