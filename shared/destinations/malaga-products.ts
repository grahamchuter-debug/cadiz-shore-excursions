import type { BookableProductConfig } from "../world-booking/types";
import { malagaBookingCore } from "./malaga";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

/**
 * Live on the shared checkout. €95 per person, aged 8 and over.
 * Expected supplier cost €67 stays in the fulfilment task, not on the customer page.
 */
export const MALAGA_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    id: "caminito-del-rey",
    destinationId: malagaBookingCore.id,
    slug: "caminito-del-rey",
    name: "Caminito del Rey",
    durationLabel: "Depart 10:30, back in the city about 17:00–18:00",
    bookingMode: "request",
    availability: "live",
    bookingPath: "/book/caminito-del-rey/",
    receivedPath: "/book/caminito-del-rey/received/",
    confirmedPath: "/book/caminito-del-rey/received/",
    productPath: "/shore-excursions/caminito-del-rey/",
    pricing: {
      model: "flat_per_guest",
      currency: "EUR",
      pricePerGuest: 95,
      adultAmount: 95,
      childAmount: null,
      childPricingStatus: "not_sold",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Guests aged 8 and over", minAge: 8, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Under 8", minAge: null, maxAge: 7, pricingStatus: "not_sold" },
      { id: "infant", label: "Infants", minAge: null, maxAge: null, pricingStatus: "not_sold" },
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
      timeZone: "Europe/Madrid",
      customerParagraph:
        "This excursion does not include a free-cancellation window. If we cannot provide it, the payment is refunded in full.",
    },
    requiresVerifiedDeparture: true,
    supplierProductCode: "CAMINITO",
    schedulePortSlug: "malaga",
    fulfilmentInstruction:
      "Book Caminito del Rey with Málaga South Experiences for this ship and date. Expected supplier cost €67 per person. Selling price €95. Every guest must be 8 or over. Meeting point is Málaga Town Hall at 10:30, with no cruise-terminal pickup. If Málaga South Experiences cannot take the party, check Shore Excursions Group only for an equivalent itinerary, with places and an acceptable cost. If neither supplier can provide it, decline the booking so the customer is refunded in full. Do not put the supplier cost or the fallback supplier on the customer email.",
    pendingCommercialRules: [
      "Customer cancellation is not free. The supplier publishes both a 10-day refund for day trips and a statement that day trips are not refunded. Do not promise the customer a free cancellation.",
      "If we cannot provide the excursion, refund the customer in full after the fallback check.",
    ],
  },
];

export function findMalagaBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return MALAGA_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
