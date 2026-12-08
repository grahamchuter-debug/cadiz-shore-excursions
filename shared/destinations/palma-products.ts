import type { BookableProductConfig } from "../world-booking/types";
import { palmaBookingCore } from "./palma";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

/**
 * Sóller and Valldemossa is commercially approved. Payment uses the existing
 * Cádiz Stripe account. The customer is reserving, not receiving supplier
 * confirmation, until Wow A Tour confirms the operator booking.
 */
export const PALMA_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    id: "soller-valldemossa",
    destinationId: palmaBookingCore.id,
    slug: "soller-valldemossa",
    name: "Sóller and Valldemossa",
    durationLabel: "About 5 hours",
    bookingMode: "request",
    availability: "live",
    bookingPath: "/book/soller-valldemossa/",
    receivedPath: "/book/soller-valldemossa/received/",
    confirmedPath: "/book/soller-valldemossa/received/",
    productPath: "/shore-excursions/soller-valldemossa/",
    pricing: {
      model: "adult_child",
      currency: "EUR",
      adultAmount: 89,
      childAmount: 55,
      childPricingStatus: "priced",
      infantAmount: 0,
      infantPricingStatus: "priced",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Adults aged 13+", minAge: 13, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Children aged 3–12", minAge: 3, maxAge: 12, pricingStatus: "priced" },
      { id: "infant", label: "Infants aged 0–2", minAge: 0, maxAge: 2, pricingStatus: "priced" },
    ],
    capacity: {
      minGuests: 1,
      maxGuestsPerBooking: 8,
      maxGuestsPerBookingSource: "approved",
      supplierGroupSize: null,
      maxGuestsPerGuide: null,
    },
    requiredCustomerFields: ["name", "email", "phone"],
    requiredPassengerFields: [],
    supplier: OPERATIONS,
    paymentSettlement: "charge_refund",
    requiresVerifiedDeparture: true,
    supplierProductCode: "SOLLER-VALLDEMOSSA",
    customerCancellationParagraph:
      "You can cancel for a full refund until 48 hours before the ship's published arrival. After that, the payment is not refunded, unless we cannot provide the excursion.",
    cancellationPolicy: {
      kind: "hours_before_reference",
      hours: 48,
      reference: "ship_arrival",
      timeZone: "Europe/Madrid",
      customerParagraph:
        "You can cancel for a full refund until 48 hours before the ship's published arrival. After that, the payment is not refunded, unless we cannot provide the excursion.",
      supplierBufferNote:
        "Do not wait for the customer's 48-hour cancellation deadline. Place with No Frills promptly; the customer window is a buffer against the supplier deadline.",
    },
    schedulePortSlug: "palma",
    fulfilmentInstruction:
      "Place Sóller and Valldemossa with No Frills Excursions. The operator confirmed this excursion runs on every approved 2027 Palma cruise date. Adults €89, children €55, infants free. Customer cancellation is 48 hours before the ship's published arrival.",
    pendingCommercialRules: [
      "Supplier inventory is not live. A paid reservation waits for Wow A Tour to place it with No Frills.",
      "If No Frills cannot take the party, decline the booking so the card payment is refunded in full.",
    ],
  },
];

export function findPalmaBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return PALMA_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
