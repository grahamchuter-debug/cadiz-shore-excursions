import type { BookableProductConfig } from "../world-booking/types";
import { laspalmasBookingCore } from "./laspalmas";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

/**
 * Live on the shared checkout. Adults €53, children aged 6–13 €31.
 * Supplier cost stays in the fulfilment task.
 */
export const LASPALMAS_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    id: "gran-canaria-and-roque-nublo",
    destinationId: laspalmasBookingCore.id,
    slug: "gran-canaria-and-roque-nublo",
    name: "Gran Canaria and Roque Nublo",
    durationLabel: "Meet 09:45, about 7.5 hours",
    bookingMode: "request",
    availability: "live",
    bookingPath: "/book/gran-canaria-and-roque-nublo/",
    receivedPath: "/book/gran-canaria-and-roque-nublo/received/",
    confirmedPath: "/book/gran-canaria-and-roque-nublo/received/",
    productPath: "/shore-excursions/gran-canaria-and-roque-nublo/",
    pricing: {
      model: "adult_child",
      currency: "EUR",
      adultAmount: 53,
      childAmount: 31,
      childPricingStatus: "priced",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Adults aged 14 and over", minAge: 14, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Children aged 6–13", minAge: 6, maxAge: 13, pricingStatus: "priced" },
      { id: "infant", label: "Under 6", minAge: null, maxAge: 5, pricingStatus: "not_sold" },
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
    cancellationPolicy: {
      kind: "none",
      timeZone: "Atlantic/Canary",
      customerParagraph:
        "This excursion does not include a free-cancellation window. If we cannot provide it, the payment is refunded in full.",
    },
    requiresVerifiedDeparture: true,
    supplierProductCode: "ROQUE-NUBLO",
    schedulePortSlug: "laspalmas",
    fulfilmentInstruction:
      "Book the Bandama, highlands and Roque Nublo route with Trip Gran Canaria for this ship and date. Supplier cost €48 per adult and €28 per child aged 6–13. Selling price €53 and €31. Commission 0%. Meet at the main door of Mercado de Vegueta at 09:45. There is no cruise-terminal pickup. The published days are Monday, Wednesday and Saturday, and the route takes about 7.5 hours. If Trip Gran Canaria cannot take the party, decline the booking so the customer is refunded in full. Do not put the supplier cost on the customer email.",
    pendingCommercialRules: [
      "The supplier does not refund a cancellation within 24 hours of departure. No free-cancellation window is published, so the customer is not offered one.",
      "If we cannot provide the excursion, refund the customer in full.",
    ],
  },
];

export function findLaspalmasBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return LASPALMAS_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
