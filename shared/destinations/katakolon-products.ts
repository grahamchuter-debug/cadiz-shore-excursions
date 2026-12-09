import type { BookableProductConfig } from "../world-booking/types";
import { katakolonBookingCore } from "./katakolon";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

const STANDARD =
  "You can cancel for a full refund more than 14 days before the excursion. From 14 days before the excursion, the payment is not refunded, unless we cannot provide it.";

const POLICY = {
  kind: "days_before_service_date" as const,
  days: 14,
  timeZone: "Europe/Athens",
};

const SHARED = {
  destinationId: katakolonBookingCore.id,
  bookingMode: "request" as const,
  supplier: OPERATIONS,
  paymentSettlement: "charge_refund" as const,
  customerCheckout: "direct" as const,
  requiresVerifiedDeparture: true,
  schedulePortSlug: "katakolon",
  requiredCustomerFields: ["name", "email", "phone"] as const,
  requiredPassengerFields: [] as const,
  capacity: {
    minGuests: 1,
    maxGuestsPerBooking: 8,
    maxGuestsPerBookingSource: "approved" as const,
    supplierGroupSize: null,
    maxGuestsPerGuide: null,
  },
  ageBands: [
    { id: "adult", label: "Per person", minAge: null, maxAge: null, pricingStatus: "priced" as const },
    { id: "child", label: "Children", minAge: null, maxAge: null, pricingStatus: "not_sold" as const },
    { id: "infant", label: "Infants", minAge: null, maxAge: null, pricingStatus: "not_sold" as const },
  ],
  customerCancellationParagraph: STANDARD,
  cancellationPolicy: { ...POLICY, customerParagraph: STANDARD },
};

/**
 * 017 shared Olympia. Retail USD 125 approved 9 Dec 2026. Expected cost is the SEG promo
 * USD 112.99. Same commercial-override pattern as Turtle: accepted standard fallback USD 144.99
 * must not close checkout; a live cost above that rate is flagged (ops_alert
 * supplier_price_above_approved_fallback). 018 private stays enquiryOnly.
 */
export const KATAKOLON_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    ...SHARED,
    availability: "live",
    id: "ancient-olympia-and-museum-tour",
    slug: "ancient-olympia-and-museum-tour",
    name: "Ancient Olympia & Archaeological Museum",
    durationLabel: "4 hours 30 minutes",
    bookingPath: "/book/ancient-olympia-and-museum-tour",
    receivedPath: "/book/ancient-olympia-and-museum-tour/received/",
    confirmedPath: "/book/ancient-olympia-and-museum-tour/received",
    productPath: "/shore-excursions/ancient-olympia-and-museum-tour",
    pricing: {
      model: "flat_per_guest",
      currency: "USD",
      pricePerGuest: 125,
      adultAmount: 125,
      childAmount: null,
      childPricingStatus: "not_sold",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: false,
    },
    customerMeetingInstructions:
      "The departure point is approximately a 5 to 10 minute walk from the Katakolon cruise pier. Full directions are on your confirmation. Times are Greece local time and can differ from the time shown on your ship.",
    supplierProductCode: "EUKAANCOLYARCHMUS",
    expectedSupplierCostPerPayingGuestCents: 11299,
    costGuard: {
      minimumContributionCents: 0,
      adultCostCents: 11299,
      childCostCents: null,
      supplierPricePage:
        "https://www.shoreexcursionsgroup.com/tour/ancient-olympia-archeological-museum/eukaancolyarchmus",
      commercialOverride: {
        approver: "Graham",
        date: "2026-12-09",
        reason:
          "SEG promotional adult cost USD 112.99 is the expected purchasing cost. The struck standard rate USD 144.99 is an accepted fallback. A negative contribution at that standard rate after card fees is allowed and must not close a new reservation. A live adult cost above USD 144.99 is an unapproved increase.",
        acceptedStandardRateCents: 14499,
      },
    },
    fulfilmentInstruction:
      "Place Ancient Olympia & Archaeological Museum through the existing Shore Excursions Group process. Product code EUKAANCOLYARCHMUS. Expected adult supplier cost USD 112.99 (SEG promotional rate). Selling price USD 125 per person (Graham approved 9 December 2026). The checkout guard uses the expected adult cost USD 112.99. Graham approved on 2026-12-09 that the standard rate USD 144.99 may be negative after card fees and must not close a new reservation. A live cost above that approved rate is flagged for commercial review (ops_alert supplier_price_above_approved_fallback). Existing reservations are not rewritten. Do not put the supplier cost, the list price, the contribution, or the product code in the customer email. Duration 4 hours 30 minutes. Entrance fees are not included (about EUR 20 adult locally; EUR 3 wireless guide system may apply for groups of 25+). Meeting is a 5 to 10 minute walk from the pier. Customer cancellation is a full refund more than 14 days before the excursion. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation. Local Greek operator name and MH.T.E. number were not verifiable from SEG pages on 9 December 2026.",
    pendingCommercialRules: [
      "Do not put EUKAANCOLYARCHMUS, USD 112.99, USD 144.99, or the contribution on the customer page.",
      "Do not invent a Greek tourism licence or present a UK Companies House number as one.",
      "Do not promise SEG's cash Return-to-Ship Guarantee on the destination site.",
      "Ages 3 and under are free at the supplier; do not invent a child retail category.",
    ],
    supplierReferenceNotes: [
      "SEG cruise-selected product page on 9 December 2026 showed promotional sale USD 112.99 and struck list USD 144.99.",
      "Norwegian Gem 14 September 2027 verified available with departure 10:30 AM after selecting sail 2027-09-12 (7 nights).",
      "Cost guard: expected adult cost USD 112.99; Graham commercial override 2026-12-09 accepts standard fallback USD 144.99 without closing; above that rate → ops_alert supplier_price_above_approved_fallback.",
    ],
  },
  {
    ...SHARED,
    availability: "enquiryOnly",
    id: "private-olympia-tour",
    slug: "private-olympia-tour",
    name: "Private Ancient Olympia & Archaeological Museum",
    durationLabel: "4 hours 30 minutes",
    bookingPath: "/enquire",
    receivedPath: "/enquire",
    confirmedPath: "/enquire",
    productPath: "/shore-excursions/private-olympia-tour",
    pricing: {
      // Recorded against the verified 2-adult matrix row for Laura / ops.
      // Shared checkout cannot safely apply the full party-size matrix yet.
      model: "flat_per_guest",
      currency: "USD",
      pricePerGuest: 788,
      adultAmount: 788,
      childAmount: null,
      childPricingStatus: "not_sold",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: true,
    },
    customerMeetingInstructions:
      "Your private excursion departs from Katakolon cruise pier. Full meeting instructions are provided with your confirmed reservation. Times are Greece local time.",
    supplierProductCode: "EUKAPVTANCOLYMUSJS",
    expectedSupplierCostPerPayingGuestCents: 71599,
    costGuard: {
      minimumContributionCents: 0,
      // Verified 2-adult matrix price USD 715.99 pp (not the USD 85.99 “from” banner).
      adultCostCents: 71599,
      childCostCents: null,
      supplierPricePage:
        "https://www.shoreexcursionsgroup.com/tour/private-ancient-olympia-and-archaeological-museum/eukapvtancolymusjs/",
    },
    fulfilmentInstruction:
      "Private Ancient Olympia & Archaeological Museum is enquiry / manual quote only until party-size pricing is on shared checkout. Product code EUKAPVTANCOLYMUSJS. Verified 2-adult matrix cost USD 715.99 per person (total USD 1,431.98) on 9 December 2026 after cruise selection. Proposed retail for 2 adults is USD 788 per person (USD 1,576 total) from the 10 percent rounding rule. Expected contribution USD 72.01 per person before fees. Do not sell from the USD 85.99 “from” banner (47-guest tier). Entrance fees are included. Leaves from the cruise pier. Duration 4 hours 30 minutes. Do not put supplier costs or the product code in the customer email. Local Greek operator name and MH.T.E. number were not verifiable from SEG pages on 9 December 2026.",
    pendingCommercialRules: [
      "Online card payment stays closed (enquiryOnly) until genuine party-size pricing is supported.",
      "Do not put EUKAPVTANCOLYMUSJS, USD 715.99, or the USD 72.01 contribution on the customer page.",
      "Never advertise the USD 85.99 starting price for a two-person booking.",
    ],
    supplierReferenceNotes: [
      "Party-size matrix verified 9 December 2026: 1=$1,413.99; 2–3=$715.99; 4=$535.99; … 47=$85.99.",
      "Norwegian Gem 14 September 2027 verified available with departure 10:00 AM after selecting sail 2027-09-12 (7 nights).",
      "Cost guard recorded for the 2-adult row. Do not enable live checkout without matrix pricing.",
    ],
  },
];

export function findKatakolonBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return KATAKOLON_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
