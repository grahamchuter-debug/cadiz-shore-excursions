import type { BookableProductConfig } from "../world-booking/types";
import { antiguaBookingCore } from "./antigua";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

/**
 * The Antiguan Experience. Selling price is the listed supplier price plus 10%.
 * The $78.99 figure on the supplier page on 8 Dec 2026 was a sale, not the planning cost.
 * Customer cancellation uses the shared 14-day direct-checkout sentence.
 */
export const ANTIGUA_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    id: "the-antiguan-experience",
    destinationId: antiguaBookingCore.id,
    slug: "the-antiguan-experience",
    name: "The Antiguan Experience",
    durationLabel: "4 hours",
    bookingMode: "request",
    availability: "live",
    bookingPath: "/book/the-antiguan-experience/",
    receivedPath: "/book/the-antiguan-experience/received/",
    confirmedPath: "/book/the-antiguan-experience/received/",
    productPath: "/the-antiguan-experience/",
    pricing: {
      model: "flat_per_guest",
      currency: "USD",
      pricePerGuest: 108.89,
      adultAmount: 108.89,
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
    customerCancellationParagraph:
      "You can cancel for a full refund more than 14 days before the excursion. From 14 days before the excursion, the payment is not refunded, unless we cannot provide it.",
    cancellationPolicy: {
      kind: "days_before_service_date",
      days: 14,
      timeZone: "America/Antigua",
      customerParagraph:
        "You can cancel for a full refund more than 14 days before the excursion. From 14 days before the excursion, the payment is not refunded, unless we cannot provide it.",
    },
    requiresVerifiedDeparture: true,
    supplierProductCode: "CAAGEXP",
    schedulePortSlug: "antigua",
    fulfilmentInstruction:
      "Place The Antiguan Experience through the existing Shore Excursions Group process. Product code CAAGEXP. The sustainable listed price on 8 December 2026 was USD 98.99 per person. A USD 78.99 sale was also displayed and is not the planning cost unless that sale is still the price charged when you book; record the invoiced cost. The selling price is USD 108.89 per person, which is the USD 98.99 price plus 10 percent. The expected contribution against USD 98.99 is USD 9.90 per person before fees and taxes. Do not put the supplier price, the sale price, or the contribution in the customer email. The tour is 4 hours. It is a standard group excursion, not a small group. Lunch and beverages are included. Meeting is a 5 to 10 minute walk from the cruise pier; the supplier sends the exact meeting point after confirmation. There is no cruise-ship pickup. Guests must be able to step in and out of the vehicle. It is not wheelchair accessible. Activity is moderate. Customer cancellation is a full refund more than 14 days before the excursion, and the payment is not refunded from the 14th day. If it cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put CAAGEXP, the USD 98.99 cost, the USD 78.99 sale, or the contribution on the customer page.",
      "Do not describe the tour as a small group or as a cruise-ship pickup.",
    ],
    supplierReferenceNotes: [
      "SEG operating dates on 8 December 2026 ran every day from 2026-12-10 through 2029-04-10. No departure clock was published on the product page.",
    ],
  },
];

export function findAntiguaBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return ANTIGUA_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
