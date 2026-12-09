import type { BookableProductConfig } from "../world-booking/types";
import { amberCoveBookingCore } from "./amber-cove";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

const CANCELLATION =
  "You can cancel for a full refund more than 14 days before the excursion. From 14 days before the excursion, the payment is not refunded, unless we cannot provide it.";

/**
 * Small Group Damajagua Waterfalls Adventure.
 * Selling price USD 89 is Graham's approved figure. Expected supplier cost USD 78.99.
 */
export const AMBER_COVE_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    id: "damajagua-falls",
    destinationId: amberCoveBookingCore.id,
    slug: "damajagua-falls",
    name: "Small Group Damajagua Waterfalls Adventure",
    durationLabel: "4 hours",
    bookingMode: "request",
    availability: "live",
    bookingPath: "/book/damajagua-falls",
    receivedPath: "/book/damajagua-falls/received",
    confirmedPath: "/book/damajagua-falls/received",
    productPath: "/damajagua-falls",
    pricing: {
      model: "flat_per_guest",
      currency: "USD",
      pricePerGuest: 89,
      adultAmount: 89,
      childAmount: null,
      childPricingStatus: "not_sold",
      infantAmount: null,
      infantPricingStatus: "not_sold",
      pricingNeedsConfirmation: false,
    },
    ageBands: [
      { id: "adult", label: "Per person, aged 11 or over", minAge: 11, maxAge: null, pricingStatus: "priced" },
      { id: "child", label: "Under 11", minAge: null, maxAge: 10, pricingStatus: "not_sold" },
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
    minimumAge: 11,
    supplier: OPERATIONS,
    paymentSettlement: "charge_refund",
    customerCheckout: "direct",
    customerCancellationParagraph: CANCELLATION,
    cancellationPolicy: {
      kind: "days_before_service_date",
      days: 14,
      timeZone: "America/Santo_Domingo",
      customerParagraph: CANCELLATION,
    },
    customerMeetingInstructions:
      "Meet your guide just outside the main gates of the Amber Cove cruise centre, about a 10-minute walk from the pier. Times are Dominican Republic local time and can differ from the time shown on your ship.",
    requiresVerifiedDeparture: true,
    supplierProductCode: "CAACDAMA",
    schedulePortSlug: "amber-cove",
    expectedSupplierCostPerPayingGuestCents: 7899,
    fulfilmentInstruction:
      "Place Small Group Damajagua Waterfalls Adventure through the existing Shore Excursions Group process. Product code CAACDAMA. Expected supplier cost USD 78.99 per person. The SEG standard price stated for this product is USD 85.99; flag any supplier price increase above USD 78.99, and also flag if the standard price moves above USD 85.99. Selling price USD 89 per person was explicitly approved. Expected contribution USD 10.01 per person before payment fees and taxes. Record the invoiced cost. Do not put the supplier cost, the standard price, the contribution, or the product code in the customer email. Duration 4 hours. Minimum age 11. Strenuous activity: excellent fitness and confident swimming are required. About a 45-minute uphill hike. Helmet and life jacket are included and mandatory. Small-group departure, but Damajagua Park combines groups. On cruise-ship days the route is a maximum of four waterfalls, subject to weather, river conditions and park decisions. Do not promise all 27 waterfalls or lunch. Included: bottled water, fresh fruit and rum punch. Meeting point: just outside the main gates of the Amber Cove cruise centre, about 10 minutes' walk from the pier. Water shoes are not accepted. Suitable trainers or sports sandals with grip and a back strap are required. Optional shoe rental at base camp is USD 3. Optional park photo package is about USD 50. A participation waiver is mandatory. Local operator is not verified. Do not name Viator 22295P10, Jump Crew, JulesPuertoPlata, or Iguana Mama as the operator. Before confirming, check the ship is alongside at Amber Cove and not at Taino Bay. Ships on the same dates that were left off the calendar because they were identified as Taino Bay: MSC Grandiosa on 9 December 2026, Resilient Lady on 10 December 2026, Allure of the Seas and Norwegian Pearl on 11 December 2026. Customer cancellation is a full refund more than 14 days before the excursion. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put CAACDAMA, USD 78.99, USD 85.99, or the USD 10.01 contribution on the customer page.",
      "Do not name a local operator, Viator, Jump Crew, JulesPuertoPlata, or Iguana Mama on the customer page.",
      "Do not advertise lunch or all 27 waterfalls.",
      "Every guest must be 11 or over. Enforce that acknowledgement before payment.",
    ],
    supplierReferenceNotes: [
      "The unsigned SEG product page on 8 December 2026 showed only 2026-12-09, 2026-12-10 and 2026-12-11. That list is not the catalogue. A winter cruise-selection sweep the same day verified 137 Amber Cove calls from 2026-12-11 through 2027-04-28. Calls the cruise search did not return, including the four calls on 9 and 10 December, stay closed.",
      "Displayed purchase price on that page was USD 78.99. The standard price of USD 85.99 was also shown. Selling price USD 89 is the approved retail price.",
      "Unverified leads, not the operator of this SEG product: Viator 22295P10 Damajagua Waterfalls Adrenalin Adventure Amber Cove-Taino Bay, and a Jump Crew / JulesPuertoPlata connection. Iguana Mama at https://www.iguanamama.com/ is a possible direct supplier, also unverified.",
    ],
  },
];

export function findAmberCoveBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return AMBER_COVE_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
