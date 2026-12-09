import type { BookableProductConfig } from "../world-booking/types";
import { barcelonaBookingCore } from "./barcelona";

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
  timeZone: "Europe/Madrid",
};

const SHARED = {
  destinationId: barcelonaBookingCore.id,
  bookingMode: "request" as const,
  availability: "live" as const,
  supplier: OPERATIONS,
  paymentSettlement: "charge_refund" as const,
  customerCheckout: "direct" as const,
  requiresVerifiedDeparture: true,
  schedulePortSlug: "barcelona",
  requiredCustomerFields: ["name", "email", "phone"] as const,
  customerCancellationParagraph: STANDARD,
  cancellationPolicy: { ...POLICY, customerParagraph: STANDARD },
};

/**
 * Barcelona 019–022. Retail and commercial overrides approved by Graham 9 Dec 2026.
 * Child retail = ceil(SEG child cost × 1.10). 021 infants 0–2 free and count in capacity.
 * Cancellation: standard SEG 14-day free cancel on all four. SEG help FAQ and product pages
 * did not publish a separate non-refundable timed-ticket restriction for 020 (Sagrada/Park Güell);
 * no Athens-style ticket caveat is applied unless SEG later requires one.
 */
export const BARCELONA_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    ...SHARED,
    id: "city-highlights",
    slug: "city-highlights",
    name: "Barcelona City Highlights",
    durationLabel: "4 hours 30 minutes",
    bookingPath: "/book/city-highlights",
    receivedPath: "/book/city-highlights/received/",
    confirmedPath: "/book/city-highlights/received",
    productPath: "/shore-excursions/city-highlights",
    pricing: {
      model: "adult_child",
      currency: "USD",
      pricePerGuest: null,
      adultAmount: 87,
      childAmount: 76,
      childPricingStatus: "priced",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Adults (13+)", minAge: 13, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Children (4–12)", minAge: 4, maxAge: 12, pricingStatus: "priced" },
      { id: "infant", label: "Under 4", minAge: null, maxAge: 3, pricingStatus: "not_sold" },
    ],
    capacity: {
      minGuests: 1,
      maxGuestsPerBooking: 8,
      maxGuestsPerBookingSource: "approved",
      supplierGroupSize: 20,
      maxGuestsPerGuide: 20,
    },
    requiredPassengerFields: [],
    customerMeetingInstructions:
      "The meeting point is approximately 10–15 minutes from the cruise terminal by taxi (not included, about €15 each way). Full directions are on your confirmation. Times are Spain local time and can differ from the time shown on your ship. Allow time for your independent return to the ship.",
    supplierProductCode: "EUBCJULVILLAGE",
    expectedSupplierCostPerPayingGuestCents: 7899,
    costGuard: {
      minimumContributionCents: 0,
      adultCostCents: 7899,
      childCostCents: 6899,
      supplierPricePage: "https://www.shoreexcursionsgroup.com/tour/highlights-barcelona/eubcjulvillage",
      commercialOverride: {
        approver: "Graham",
        date: "2026-12-09",
        reason:
          "SEG promotional adult cost USD 78.99 is the expected purchasing cost. The struck standard rate USD 98.99 is an accepted fallback. A negative contribution at that standard rate after card fees is allowed and must not close a new reservation. A live adult cost above USD 98.99 is an unapproved increase.",
        acceptedStandardRateCents: 9899,
      },
    },
    fulfilmentInstruction:
      "Place Barcelona City Highlights through the existing Shore Excursions Group process. Product code EUBCJULVILLAGE. Master product WAT-ESP-BCN-CITY-HIGHLIGHTS-019. Expected adult supplier cost USD 78.99 (SEG promotional rate). Expected child (ages 4–12) supplier cost USD 68.99. Selling prices USD 87 adult and USD 76 child (Graham approved 9 December 2026; child = ceil(68.99×1.10)). The checkout guard uses expected adult cost USD 78.99. Graham approved on 2026-12-09 that the standard rate USD 98.99 may be negative after card fees and must not close a new reservation. A live cost above that approved rate is flagged (ops_alert supplier_price_above_approved_fallback). Existing reservations are not rewritten. Do not put the supplier cost, list price, contribution, or product code in the customer email. Duration 4 hours 30 minutes. Standard group, maximum 20 travellers per guide. Narrated in English and Spanish. Casa Batlló and La Pedrera are exterior only. Montjuïc cable car is included subject to operation (may be unavailable late January–early March for maintenance and on windy days). Taxi to/from meeting not included. Cathedral, Santa Maria del Mar and Montjuïc Castle entrances not included. Customer cancellation is a full refund more than 14 days before the excursion. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put EUBCJULVILLAGE, USD 78.99, USD 98.99, USD 68.99, or the contribution on the customer page.",
      "Do not sell under-4 online; SEG did not publish free infant pricing for this product.",
    ],
    supplierReferenceNotes: [
      "masterProductId WAT-ESP-BCN-CITY-HIGHLIGHTS-019. Channels: local (CAS later).",
      "SEG product page 9 December 2026: sale USD 78.99, list USD 98.99; children ages 4–12 USD 68.99.",
      "Cost guard: expected adult USD 78.99; Graham commercial override 2026-12-09 accepts standard fallback USD 98.99; above → ops_alert supplier_price_above_approved_fallback.",
    ],
  },
  {
    ...SHARED,
    id: "gaudi-highlights",
    slug: "gaudi-highlights",
    name: "Sagrada Família & Park Güell",
    durationLabel: "4 hours",
    bookingPath: "/book/gaudi-highlights",
    receivedPath: "/book/gaudi-highlights/received/",
    confirmedPath: "/book/gaudi-highlights/received",
    productPath: "/shore-excursions/gaudi-highlights",
    pricing: {
      model: "adult_child",
      currency: "USD",
      pricePerGuest: null,
      adultAmount: 187,
      childAmount: 146,
      childPricingStatus: "priced",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Adults (11+)", minAge: 11, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Children (4–10)", minAge: 4, maxAge: 10, pricingStatus: "priced" },
      { id: "infant", label: "Under 4", minAge: null, maxAge: 3, pricingStatus: "not_sold" },
    ],
    capacity: {
      minGuests: 1,
      maxGuestsPerBooking: 8,
      maxGuestsPerBookingSource: "approved",
      supplierGroupSize: null,
      maxGuestsPerGuide: null,
    },
    requiredPassengerFields: [],
    customerMeetingInstructions:
      "This is an afternoon excursion. The tour departure time for your selected ship and date is shown before payment. The meeting point is approximately 30 minutes from the cruise terminal by taxi (not included, about €20 each way). Full directions are on your confirmation. Times are Spain local time. Guiding may be English, Spanish, or bilingual depending on the selected departure — confirmed before payment when the supplier publishes it for that slot. Transfer between the two attractions is included only when the selected supplier option includes it; do not assume it. Tower access is not included. Allow time for your independent return to the ship.",
    supplierProductCode: "EUBCJULSAGFT",
    expectedSupplierCostPerPayingGuestCents: 16999,
    costGuard: {
      minimumContributionCents: 0,
      adultCostCents: 16999,
      childCostCents: 13199,
      supplierPricePage:
        "https://www.shoreexcursionsgroup.com/tour/sagrada-familia-and-park-guell-afternoon-experienc/eubcjulsagft",
    },
    fulfilmentInstruction:
      "Place Sagrada Família & Park Güell Afternoon Experience through the existing Shore Excursions Group process. Product code EUBCJULSAGFT. Master product WAT-ESP-BCN-SAGRADA-PARK-GUELL-020. Expected adult supplier cost USD 169.99 (no separate struck list on the product page on 9 December 2026). Expected child (ages 4–10) supplier cost USD 131.99. Selling prices USD 187 adult and USD 146 child (Graham approved 9 December 2026; child = ceil(131.99×1.10)). Flag any live adult cost above USD 169.99. Existing reservations are not rewritten. Do not put the supplier cost, contribution, or product code in the customer email. Duration 4 hours. Afternoon departure only — confirm the published tour clock fits arrival taxi (~30 min), the 4-hour tour, return taxi, and 60 minutes before ship departure. Basilica and Park Güell admissions included. Tower access not included. Transfer between sites only if the selected option includes it. Guiding bilingual or monolingual by date/time. Not recommended for mobility issues. Customer cancellation is the standard full refund more than 14 days before the excursion. SEG help FAQ and this product page did not publish a separate non-refundable timed-ticket restriction; do not add an Athens-style ticket caveat unless SEG later requires one. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put EUBCJULSAGFT, USD 169.99, USD 131.99, or the contribution on the customer page.",
      "Do not promise inter-attraction transport unless the selected supplier option includes it.",
      "Do not promise tower access.",
      "Show the afternoon departure time before payment.",
    ],
    supplierReferenceNotes: [
      "masterProductId WAT-ESP-BCN-SAGRADA-PARK-GUELL-020. Channels: local (CAS later).",
      "SEG product page 9 December 2026: Price USD 169.99 only; children ages 4–10 USD 131.99; Afternoon Experience.",
      "Cancellation: SEG general 14-day rule. No product-page timed-ticket non-refund exception found 9 December 2026 (Graham confirmed plain 14-day).",
    ],
  },
  {
    ...SHARED,
    id: "full-day-barcelona-tours",
    slug: "full-day-barcelona-tours",
    name: "Small Group Barcelona & Montserrat",
    durationLabel: "8 hours",
    bookingPath: "/book/full-day-barcelona-tours",
    receivedPath: "/book/full-day-barcelona-tours/received/",
    confirmedPath: "/book/full-day-barcelona-tours/received",
    productPath: "/shore-excursions/full-day-barcelona-tours",
    pricing: {
      model: "adult_child",
      currency: "USD",
      pricePerGuest: null,
      adultAmount: 240,
      childAmount: null,
      childPricingStatus: "not_sold",
      infantAmount: 0,
      infantPricingStatus: "priced",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Per person (3+)", minAge: 3, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Children", minAge: null, maxAge: null, pricingStatus: "not_sold" },
      { id: "infant", label: "Infants (0–2)", minAge: 0, maxAge: 2, pricingStatus: "priced" },
    ],
    capacity: {
      minGuests: 1,
      maxGuestsPerBooking: 8,
      maxGuestsPerBookingSource: "approved",
      supplierGroupSize: null,
      maxGuestsPerGuide: null,
    },
    // Every guest including infants must be named (SEG Full Name Each Guest).
    requiredPassengerFields: ["fullName"],
    customerMeetingInstructions:
      "For cruise passengers, the excursion departs from the cruise pier. Exact meeting arrangements are provided with your confirmed reservation. Times are Spain local time and can differ from the time shown on your ship. Infants aged two and under travel free but must be included in the reservation. Provide the first and last name of every guest, including infants.",
    supplierProductCode: "EUBCMONTS",
    expectedSupplierCostPerPayingGuestCents: 21799,
    costGuard: {
      minimumContributionCents: 0,
      adultCostCents: 21799,
      childCostCents: null,
      supplierPricePage:
        "https://www.shoreexcursionsgroup.com/tour/barcelona-montserrat-la-sagrada-familia-park-g/eubcmonts",
      commercialOverride: {
        approver: "Graham",
        date: "2026-12-09",
        reason:
          "SEG promotional adult cost USD 217.99 is the expected purchasing cost. The struck standard rate USD 267.99 is an accepted fallback. A negative contribution at that standard rate after card fees is allowed and must not close a new reservation. A live adult cost above USD 267.99 is an unapproved increase.",
        acceptedStandardRateCents: 26799,
      },
    },
    fulfilmentInstruction:
      "Place Barcelona & Montserrat through the existing Shore Excursions Group process. Product code EUBCMONTS. Master product WAT-ESP-BCN-MONTSERRAT-021. Expected adult supplier cost USD 217.99 (SEG promotional rate). No separate paid child band was published on the SEG booking form on 9 December 2026 — do not invent child retail. Infants ages 2 and under are free at the supplier and must be accounted for at booking; they count in party size/capacity and every guest including infants needs a full name. Selling price USD 240 per person (Graham approved 9 December 2026). The checkout guard uses expected adult cost USD 217.99. Graham approved on 2026-12-09 that the standard rate USD 267.99 may be negative after card fees and must not close a new reservation. A live cost above that approved rate is flagged (ops_alert supplier_price_above_approved_fallback). Existing reservations are not rewritten. Do not put the supplier cost, list price, contribution, or product code in the customer email. Duration 8 hours. Small group. English-speaking guide. Cruise pier pickup. Skip-the-line Montserrat monastery admission under supplier arrangements. Sagrada Família exterior only. Not wheelchair accessible. Customer cancellation is a full refund more than 14 days before the excursion. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put EUBCMONTS, USD 217.99, USD 267.99, or the contribution on the customer page.",
      "Do not invent a paid child category; SEG did not publish one on the booking form.",
      "Capture full name for every guest including free infants; infants count toward capacity.",
    ],
    supplierReferenceNotes: [
      "masterProductId WAT-ESP-BCN-MONTSERRAT-021. Channels: local (CAS later).",
      "SEG product page 9 December 2026: sale USD 217.99, list USD 267.99; infants 2 and under free; Full Name (Each Guest) required.",
      "Cost guard: expected adult USD 217.99; Graham commercial override 2026-12-09 accepts standard fallback USD 267.99; above → ops_alert supplier_price_above_approved_fallback.",
    ],
  },
  {
    ...SHARED,
    id: "food-and-tapas",
    slug: "food-and-tapas",
    name: "Small Group Barcelona Tapas Tour",
    durationLabel: "3 hours 30 minutes",
    bookingPath: "/book/food-and-tapas",
    receivedPath: "/book/food-and-tapas/received/",
    confirmedPath: "/book/food-and-tapas/received",
    productPath: "/shore-excursions/food-and-tapas",
    pricing: {
      model: "flat_per_guest",
      currency: "USD",
      pricePerGuest: 141,
      adultAmount: 141,
      childAmount: null,
      childPricingStatus: "not_sold",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Per person, aged 14 or over", minAge: 14, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Under 14", minAge: null, maxAge: 13, pricingStatus: "not_sold" },
      { id: "infant", label: "Infants", minAge: null, maxAge: null, pricingStatus: "not_sold" },
    ],
    capacity: {
      minGuests: 1,
      maxGuestsPerBooking: 8,
      maxGuestsPerBookingSource: "approved",
      supplierGroupSize: 12,
      maxGuestsPerGuide: 12,
    },
    requiredPassengerFields: [],
    minimumAge: 14,
    customerMeetingInstructions:
      "The meeting point is approximately 11 minutes from the cruise terminal by taxi (not included, about €10 each way). Full directions are on your confirmation. Times are Spain local time. Only departures that fit your ship’s published arrival and departure are offered. Evening departures with insufficient port time are not sold. Minimum age 14. Alcohol only for guests 18+ with ID; soft drinks for under 18. Allow time for your independent return to the ship.",
    supplierProductCode: "EUBCUABARTTEB",
    expectedSupplierCostPerPayingGuestCents: 12799,
    costGuard: {
      minimumContributionCents: 0,
      adultCostCents: 12799,
      childCostCents: null,
      supplierPricePage: "https://www.shoreexcursionsgroup.com/tour/tapas-tour-barcelona/eubcuabartteb",
      commercialOverride: {
        approver: "Graham",
        date: "2026-12-09",
        reason:
          "SEG promotional adult cost USD 127.99 is the expected purchasing cost. The struck standard rate USD 158.99 is an accepted fallback. A negative contribution at that standard rate after card fees is allowed and must not close a new reservation. A live adult cost above USD 158.99 is an unapproved increase.",
        acceptedStandardRateCents: 15899,
      },
    },
    fulfilmentInstruction:
      "Place Barcelona Tapas Tour through the existing Shore Excursions Group process. Product code EUBCUABARTTEB. Master product WAT-ESP-BCN-TAPAS-022. Expected adult supplier cost USD 127.99 (SEG promotional rate). No child or infant category — minimum age 14. Selling price USD 141 per person (Graham approved 9 December 2026). The checkout guard uses expected adult cost USD 127.99. Graham approved on 2026-12-09 that the standard rate USD 158.99 may be negative after card fees and must not close a new reservation. A live cost above that approved rate is flagged (ops_alert supplier_price_above_approved_fallback). Existing reservations are not rewritten. Do not put the supplier cost, list price, contribution, or product code in the customer email. Duration 3 hours 30 minutes. Small group, maximum 12. Eight tapas and four drinks included (soft drinks for under 18). Only open departures whose published tour clock fits after arrival+taxi and returns before ship departure with buffer; exclude incompatible evening slots. Customer cancellation is a full refund more than 14 days before the excursion. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put EUBCUABARTTEB, USD 127.99, USD 158.99, or the contribution on the customer page.",
      "Do not sell under-14. Do not invent child or infant rates.",
      "Do not open evening departures that miss all-aboard buffers.",
    ],
    supplierReferenceNotes: [
      "masterProductId WAT-ESP-BCN-TAPAS-022. Channels: local (CAS later).",
      "SEG product page 9 December 2026: sale USD 127.99, list USD 158.99; minimum age 14; max 12 guests.",
      "Cost guard: expected adult USD 127.99; Graham commercial override 2026-12-09 accepts standard fallback USD 158.99; above → ops_alert supplier_price_above_approved_fallback.",
    ],
  },
];

export function findBarcelonaBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return BARCELONA_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
