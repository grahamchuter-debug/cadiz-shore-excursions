import type { BookableProductConfig } from "../world-booking/types";
import { barbadosBookingCore } from "./barbados";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

const STANDARD =
  "You can cancel for a full refund more than 14 days before the excursion. From 14 days before the excursion, the payment is not refunded, unless we cannot provide it.";

const HARRISON =
  "Free cancellation up to 7 days before your excursion. Cancellations made within 7 days of departure are non-refundable. If we are unable to confirm your excursion after payment, you will receive a full refund.";

const POLICY14 = {
  kind: "days_before_service_date" as const,
  days: 14,
  timeZone: "America/Barbados",
};

const POLICY7 = {
  kind: "days_before_service_date" as const,
  days: 7,
  timeZone: "America/Barbados",
};

const SHARED = {
  destinationId: barbadosBookingCore.id,
  bookingMode: "request" as const,
  availability: "live" as const,
  supplier: OPERATIONS,
  paymentSettlement: "charge_refund" as const,
  customerCheckout: "direct" as const,
  requiresVerifiedDeparture: true,
  schedulePortSlug: "barbados",
  requiredCustomerFields: ["name", "email", "phone"] as const,
  requiredPassengerFields: ["fullName"] as const,
  capacity: {
    minGuests: 1,
    maxGuestsPerBooking: 8,
    maxGuestsPerBookingSource: "approved" as const,
    supplierGroupSize: null,
    maxGuestsPerGuide: null,
  },
};

function flat(adult: number, child: number, infantsFree: boolean) {
  return {
    pricing: {
      model: "adult_child" as const,
      currency: "USD" as const,
      pricePerGuest: null,
      adultAmount: adult,
      childAmount: child,
      childPricingStatus: "priced" as const,
      infantAmount: infantsFree ? 0 : null,
      infantPricingStatus: infantsFree ? ("priced" as const) : ("not_sold" as const),
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Adults (13+)", minAge: 13, maxAge: null, pricingStatus: "priced" as const },
      { id: "child", label: "Children (3–12)", minAge: 3, maxAge: 12, pricingStatus: "priced" as const },
      {
        id: "infant",
        label: "Infants (0–2)",
        minAge: 0,
        maxAge: 2,
        pricingStatus: infantsFree ? ("priced" as const) : ("not_sold" as const),
      },
    ],
  };
}

function product(
  id: string,
  name: string,
  duration: string,
  adult: number,
  child: number,
  code: string,
  adultCostCents: number,
  childCostCents: number,
  guardAdultCents: number,
  infantsFree: boolean,
  supplierPricePage: string,
  standardWatch: string,
  meeting: string,
  extra: string,
  commercialOverride?: NonNullable<BookableProductConfig["costGuard"]>["commercialOverride"],
): BookableProductConfig {
  return {
    ...SHARED,
    ...flat(adult, child, infantsFree),
    id,
    slug: id,
    name,
    durationLabel: duration,
    bookingPath: `/book/${id}`,
    receivedPath: `/book/${id}/received/`,
    confirmedPath: `/book/${id}/received`,
    productPath: `/${id}`,
    customerCancellationParagraph: STANDARD,
    cancellationPolicy: { ...POLICY14, customerParagraph: STANDARD },
    customerMeetingInstructions: meeting,
    supplierProductCode: code,
    expectedSupplierCostPerPayingGuestCents: adultCostCents,
    costGuard: {
      minimumContributionCents: 0,
      adultCostCents: guardAdultCents,
      childCostCents,
      supplierPricePage,
      ...(commercialOverride ? { commercialOverride } : {}),
    },
    fulfilmentInstruction:
      `Place ${name} through the existing Shore Excursions Group process. Product code ${code}. ` +
      `Expected adult supplier cost USD ${(adultCostCents / 100).toFixed(2)}. Expected child (ages 3–12) supplier cost USD ${(childCostCents / 100).toFixed(2)}. ` +
      (infantsFree
        ? "Infants 0–2 are free at the supplier. "
        : "Infants 0–2 are not sold online. The supplier page listed the ages and did not state a rate. Do not add an infant unless a rate is confirmed. ") +
      `${standardWatch} Selling prices are USD ${adult} adult and USD ${child} child. ` +
      (commercialOverride
        ? `The checkout guard uses the expected adult cost USD ${(guardAdultCents / 100).toFixed(2)}. ${commercialOverride.approver} approved on ${commercialOverride.date} that the standard rate USD ${(commercialOverride.acceptedStandardRateCents / 100).toFixed(2)} may be negative after card fees and must not close a new reservation. A live cost above that approved rate is flagged for commercial review. Existing reservations are not rewritten. `
        : `The checkout guard uses adult cost USD ${(guardAdultCents / 100).toFixed(2)} and refuses a new reservation when the contribution after the card fee is below the minimum. `) +
      `Do not put the supplier cost, the product code, or the contribution in the customer email. ${extra} ` +
      `Read the customer notes for every guest name, any child-seat request, and the participation acknowledgement. ` +
      `Customer cancellation is a full refund more than 14 days before the excursion. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.`,
    pendingCommercialRules: [
      `Do not put ${code} or the supplier cost on the customer page.`,
    ],
  };
}

export const BARBADOS_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  product(
    "swim-with-turtles-tour",
    "Barbados Beach Day & Turtle Swim",
    "6 hours",
    139,
    76,
    "CABRGTBCHTRT",
    9399,
    6899,
    9399,
    false,
    "https://www.shoreexcursionsgroup.com/tour/beach-turtle-day-barbados/cabrgtbchtrt",
    "Expected purchasing cost is the SEG promotional adult rate USD 93.99, generally available all year. The alternative standard rate is USD 138.99. Child USD 68.99 is the only child rate printed. Infants are not sold online.",
    "You are collected from the Bridgetown cruise pier. Return time depends on the pickup: about 2:20 PM after an 8:45 AM pickup, about 3:50 PM after a 10:00 AM pickup, and about 4:40 PM after a 10:45 or 11:00 AM pickup. Times are Barbados local time.",
    "Duration on the supplier page is 6 hours, but ship compatibility uses those pickup and return times, not the duration alone. Snorkelling is from a boat. Guests who snorkel must be able to swim and climb a ladder. Minimum snorkel age is 5. Wildlife is not guaranteed. Fins are not included. A waiver is required. Child seats for infants up to 3 can be requested.",
    {
      approver: "Graham",
      date: "2026-12-09",
      reason:
        "SEG promotional adult cost USD 93.99 is the expected purchasing cost and is generally available all year. The struck standard rate USD 138.99 is an accepted fallback. A negative contribution at that standard rate is allowed. A live adult cost above USD 138.99 is an unapproved increase.",
      acceptedStandardRateCents: 13899,
    },
  ),
  product(
    "highlights-of-barbados",
    "Small Group Highlights of Barbados",
    "4 hours",
    120,
    77,
    "CABRHIGHLIGHTSGLORY",
    10899,
    6999,
    10899,
    false,
    "https://www.shoreexcursionsgroup.com/tour/highlights-of-barbados/cabrhighlightsglory",
    "No separate struck price was shown on 9 December 2026. Flag any invoiced adult cost above USD 108.99. Child USD 69.99 was printed. Infants are not sold online.",
    "The excursion departs from the Bridgetown cruise pier and returns there. Times are Barbados local time. Your confirmation includes the meeting instructions.",
    "Supplier duration is 4 hours. Guests must be able to walk and enter and exit the vehicle. Not suitable for guests with walking difficulties or wheelchair users. Child seats for infants up to 3 can be requested. This is a small-group sightseeing tour. Do not describe it as a private tour.",
  ),
  product(
    "barbados-beach-day",
    "Carlisle Bay Beach Day",
    "6 hours",
    76,
    54,
    "CABRBEACH",
    6899,
    4899,
    6899,
    true,
    "https://www.shoreexcursionsgroup.com/tour/barbados-beach-day/cabrbeach",
    "No separate struck price was shown on 9 December 2026. Flag any invoiced adult cost above USD 68.99. The page states children under 3 are free. Child USD 48.99 was printed. Savvy on the Bay is a direct-supplier development opportunity. Do not contact them.",
    "You are collected from the Bridgetown cruise pier for Savvy on the Bay. Return time depends on the pickup: about 2:20 PM after an 8:45 AM pickup, about 3:50 PM after a 10:00 AM pickup, and about 4:40 PM after a 10:45 or 11:00 AM pickup. A guest who stays after that transfer makes their own way back. Times are Barbados local time.",
    "Duration on the supplier page is 6 hours, but ship compatibility uses those pickup and return times. The supplier cannot take wheelchairs or scooters. Guests must be able to get in and out of the vehicle. Children under 3 are free. Food is not included.",
  ),
  product(
    "bajan-paradise",
    "Bajan Paradise: Small Group Island & Beach Experience",
    "6 hours 30 minutes",
    121,
    98,
    "CABRGTBAJAN",
    10999,
    8899,
    10999,
    false,
    "https://www.shoreexcursionsgroup.com/tour/bajan-paradise-barbados/cabrgtbajan",
    "No separate struck price was shown on 9 December 2026. Flag any invoiced adult cost above USD 109.99. Child USD 88.99 was printed. Infants are not sold online.",
    "The excursion departs from the Bridgetown cruise pier and returns there, with about two hours at Carlisle Bay. Times are Barbados local time.",
    "Supplier duration is 6 hours 30 minutes. Swimming is optional and at the guest's own risk. There are no lifeguards. Not suitable for guests with walking difficulties or wheelchair users. Child seats for infants up to 3 can be requested. Small group. Optional snorkelling is not included.",
  ),
  {
    ...SHARED,
    id: "harrisons-cave-tour",
    slug: "harrisons-cave-tour",
    name: "Harrison's Cave Tour",
    durationLabel: "3 hours",
    bookingPath: "/book/harrisons-cave-tour",
    receivedPath: "/book/harrisons-cave-tour/received/",
    confirmedPath: "/book/harrisons-cave-tour/received",
    productPath: "/harrisons-cave-tour",
    pricing: {
      model: "adult_child",
      currency: "USD",
      pricePerGuest: null,
      adultAmount: 142,
      childAmount: 122,
      childPricingStatus: "priced",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Adults (12+)", minAge: 12, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Children (3–11)", minAge: 3, maxAge: 11, pricingStatus: "priced" },
      { id: "infant", label: "Infants (0–2)", minAge: 0, maxAge: 2, pricingStatus: "not_sold" },
    ],
    capacity: {
      minGuests: 1,
      maxGuestsPerBooking: 10,
      maxGuestsPerBookingSource: "approved",
      supplierGroupSize: null,
      maxGuestsPerGuide: null,
    },
    customerCancellationParagraph: HARRISON,
    cancellationPolicy: { ...POLICY7, customerParagraph: HARRISON },
    customerMeetingInstructions:
      "You are collected from the Bridgetown cruise pier for the journey inland to Harrison's Cave, and returned to the pier. The cave visit itself is about 35 to 45 minutes. The whole excursion is 3 hours. Times are Barbados local time.",
    supplierProductCode: "CABRCAVE",
    fulfilmentInstruction:
      "Place Harrison's Cave through the existing Shore Excursions Group process. Product code CABRCAVE. " +
      "Keep the existing approved selling prices: adults 12+ USD 142, children 3–11 USD 122. Do not reprice. " +
      "Infants 0–2 are not sold on new reservations. On 9 December 2026 the supplier page listed ages 0–2 and did not state a rate, so the earlier free-infant assumption is not used. " +
      "On 9 December 2026 the supplier page showed a sale of USD 134.99 adult and USD 118.99 child, and a struck standard of USD 168.99. Those figures are not a verified net and are not the selling price. No numeric cost guard is applied to this product because the net is UNKNOWN. " +
      "Customer cancellation stays free up to 7 days before the excursion. The recorded route is SEG_MANUAL / cabrcave, but supplier_verification and owner_approval are still VERIFY, so the 14-day term was not applied. " +
      "At least one adult is required. Children under 16 travel with an adult. Not wheelchair accessible. Child seats for infants up to 3 can be requested. " +
      "Do not put the supplier cost or product code in the customer email. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation. Existing reservations already taken on the previous Barbados checkout stay on that system.",
    pendingCommercialRules: [
      "Do not change the USD 142 / USD 122 prices or the 7-day cancellation. Infants are not sold online.",
      "Supplier page on 9 December 2026 did not match those selling prices. Left unchanged until Graham reconciles them.",
    ],
  },
];

export function findBarbadosBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  return BARBADOS_BOOKING_PRODUCTS.find((item) => item.slug === slugOrId || item.id === slugOrId);
}
