import type { BookableProductConfig } from "../world-booking/types";
import { kirkwallBookingCore } from "./kirkwall";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

/**
 * Own-operated Kirkwall tour. £197 per person.
 * Free cancellation more than 14 days before departure, matching the shared checkout copy.
 * Guides use four- or six-seat vehicles. More than one vehicle can run on a date.
 */
export const KIRKWALL_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    id: "orkney-charm-highlights-tour",
    destinationId: kirkwallBookingCore.id,
    slug: "orkney-charm-highlights-tour",
    name: "Small Group Orkney Charm and Highlights",
    durationLabel: "About six hours",
    bookingMode: "request",
    availability: "live",
    bookingPath: "/book/orkney-charm-highlights-tour/",
    receivedPath: "/book/orkney-charm-highlights-tour/received/",
    confirmedPath: "/book/orkney-charm-highlights-tour/received/",
    productPath: "/orkney-charm-highlights-tour/",
    pricing: {
      model: "flat_per_guest",
      currency: "GBP",
      pricePerGuest: 197,
      adultAmount: 197,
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
      maxGuestsPerBooking: 6,
      maxGuestsPerBookingSource: "approved",
      supplierGroupSize: 6,
      maxGuestsPerGuide: 6,
    },
    requiredCustomerFields: ["name", "email", "phone"],
    requiredPassengerFields: [],
    supplier: OPERATIONS,
    paymentSettlement: "charge_refund",
    customerCheckout: "direct",
    cancellationPolicy: {
      kind: "days_before_service_date",
      days: 14,
      timeZone: "Europe/London",
      customerParagraph:
        "You can cancel for a full refund more than 14 days before the excursion. From 14 days before the excursion, the payment is not refunded, unless we cannot provide it.",
    },
    requiresVerifiedDeparture: true,
    supplierProductCode: "ORKNEY-CHARM",
    schedulePortSlug: "kirkwall",
    fulfilmentInstruction:
      "Own-operated tour. Selling price £197 per person. Free cancellation more than 14 days before departure. From 14 days before departure the payment is not refunded. Collect and return at the cruise pier. About six hours: Italian Chapel, Churchill Barriers, Scapa Flow, Ring of Brodgar, Standing Stones of Stenness, Skara Brae and Skaill House. Maximum six guests per vehicle. Guides have vehicles for four or six passengers. Check intake records and live bookings for this date, including Viator, SEG, GetYourGuide and direct, before allocating seats. If the first vehicle is full, arrange another existing guide and vehicle. Additional guides can be used when one is available. Ships on the same date share that guide and vehicle pool. If no guide and vehicle can take the party, decline the booking so the customer is refunded in full. Do not tell the customer that space is unlimited or guaranteed. Do not put channel names on the customer email.",
    pendingCommercialRules: [
      "Do not describe availability as unlimited or guaranteed.",
      "Do not put more than six guests in one vehicle.",
    ],
    supplierReferenceNotes: [
      "Profitability alerts stay as they are: a loss is a warning, and a margin under 10% of revenue is an info alert. No new inventory ledger.",
    ],
  },
];

export function findKirkwallBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return KIRKWALL_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
