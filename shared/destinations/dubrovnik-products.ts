import type { BookableProductConfig } from "../world-booking/types";
import { dubrovnikBookingCore } from "./dubrovnik";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

/**
 * Small Group Highlights of Dubrovnik. €142 per person.
 * The supplier page displayed €130.82 on 7 December 2026. That is the price used
 * for the expected contribution. It is not a separately stored net rate.
 */
export const DUBROVNIK_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    id: "dubrovnik-highlights",
    destinationId: dubrovnikBookingCore.id,
    slug: "dubrovnik-highlights",
    name: "Small Group Highlights of Dubrovnik",
    durationLabel: "4 hours",
    bookingMode: "request",
    availability: "live",
    bookingPath: "/book/dubrovnik-highlights/",
    receivedPath: "/book/dubrovnik-highlights/received/",
    confirmedPath: "/book/dubrovnik-highlights/received/",
    productPath: "/shore-excursions/dubrovnik-highlights/",
    pricing: {
      model: "flat_per_guest",
      currency: "EUR",
      pricePerGuest: 142,
      adultAmount: 142,
      childAmount: null,
      childPricingStatus: "not_sold",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Per person", minAge: null, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Children", minAge: null, maxAge: null, pricingStatus: "not_sold" },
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
    customerCheckout: "direct",
    cancellationPolicy: {
      kind: "days_before_service_date",
      days: 14,
      timeZone: "Europe/Zagreb",
      customerParagraph:
        "You can cancel for a full refund more than 14 days before the excursion. From 14 days before the excursion, the payment is not refunded, unless we cannot provide it.",
    },
    expectedSupplierCostPerPayingGuestCents: 13082,
    requiresVerifiedDeparture: true,
    supplierProductCode: "EUDVHIGHOF",
    schedulePortSlug: "dubrovnik",
    fulfilmentInstruction:
      "Book Small Group Highlights of Dubrovnik through the existing SEG process. Product code EUDVHIGHOF. Include the cruise ship, date, passenger numbers, lead passenger name, phone, email and this booking reference. The supplier page displayed €130.82 per person on 7 December 2026. The selling price is €142 per person, so the expected contribution is €11.18 per person against that displayed price. Record the invoiced supplier cost and the actual contribution in the back office. Do not put the supplier name, the supplier price or the contribution in the customer email. The tour is 4 hours. The customer takes an approximately 12-minute taxi from the cruise port to the meeting point, about €10 each way, and that taxi is not included. Guests must step in and out of the vehicle and walk on cobblestones. The tour is not wheelchair accessible. Food and drinks are not included. City walls admission and the cable car are not included. Customer cancellation is a full refund more than 14 days before the excursion, and the payment is not refunded from 14 days before. If the tour cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not describe availability as guaranteed. The supplier confirms after payment.",
      "Do not put the supplier name, the €130.82 price or the contribution on the customer page.",
    ],
    supplierReferenceNotes: [
      "SEG date list checked 7 December 2026 runs from 2026-12-09 through 2027-12-31. Calls outside that list are not bookable.",
    ],
  },
];

export function findDubrovnikBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return DUBROVNIK_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
