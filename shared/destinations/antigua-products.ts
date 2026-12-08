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
      pricePerGuest: 109,
      adultAmount: 109,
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
    customerMeetingInstructions:
      "Meet at Cheers Restaurant, Heritage Quay. Leave the pier, pass the security checkpoint near the taxi dispatch desk, and meet your guide at the restaurant. The coach does not collect you from the ship. Times are Antigua local time, which can differ from the time on the ship.",
    requiresVerifiedDeparture: true,
    supplierProductCode: "CAAGEXP",
    schedulePortSlug: "antigua",
    fulfilmentInstruction:
      "Place The Antiguan Experience through the existing Shore Excursions Group process. Product code CAAGEXP. The sustainable listed price on 8 December 2026 was USD 98.99 per person. A USD 78.99 sale was also displayed and is not the planning cost unless that sale is still the price charged when you book; record the invoiced cost. The selling price is USD 109 per person, which is the USD 98.99 price plus 10 percent, rounded up to the next whole dollar. The expected contribution against USD 98.99 is USD 10.01 per person before fees and taxes. Existing bookings keep the price stored on the booking. Do not put the supplier price, the sale price, or the contribution in the customer email. The tour is 4 hours. It is a standard group excursion, not a small group. Lunch and beverages are included. Purchasing channel remains Shore Excursions Group until a direct agreement is confirmed. Local operator: Heavenly Tours, https://www.heavenly-tours.com/, Jacqueline Ramsey Phoenix (Jacqui), phoenixj@heavenly-tours.com, +1 268 774 0206. SEG emergency telephone +1 268 783 8649. Meeting point: Cheers Restaurant, Heritage Quay. Passengers leave the pier, pass the security checkpoint near the taxi dispatch desk, and meet the Heavenly Tours representative at the restaurant. All times are Antigua local time and may differ from the ship's onboard time. Before you confirm the booking, check that the latest supplier confirmation still gives this meeting point. Do not put Heavenly Tours, the contact details, SEG, or the supplier cost in the customer email. There is no cruise-ship pickup. Guests must be able to step in and out of the vehicle. It is not wheelchair accessible. Activity is moderate. Customer cancellation is a full refund more than 14 days before the excursion, and the payment is not refunded from the 14th day. If it cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put CAAGEXP, the USD 98.99 cost, the USD 78.99 sale, or the contribution on the customer page.",
      "Do not describe the tour as a small group or as a cruise-ship pickup.",
      "Do not put Heavenly Tours, Jacqui, the telephone numbers, or the purchasing channel on the customer page.",
    ],
    supplierReferenceNotes: [
      "SEG operating dates on 8 December 2026 ran every day from 2026-12-10 through 2029-04-10. No departure clock was published on the product page.",
      "Graham confirmed on 8 December 2026: local operator Heavenly Tours. Keep buying through SEG until a direct agreement is confirmed.",
    ],
  },
];

export function findAntiguaBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return ANTIGUA_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
