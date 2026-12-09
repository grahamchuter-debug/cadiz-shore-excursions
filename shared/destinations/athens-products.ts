import type { BookableProductConfig } from "../world-booking/types";
import { athensBookingCore } from "./athens";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

const STANDARD =
  "You can cancel for a full refund more than 14 days before the excursion. From 14 days before the excursion, the payment is not refunded, unless we cannot provide it.";

const PLAKA_CANCELLATION =
  `${STANDARD} Acropolis tickets, once reserved, are not refundable.`;

const POLICY = {
  kind: "days_before_service_date" as const,
  days: 14,
  timeZone: "Europe/Athens",
};

const SHARED = {
  destinationId: athensBookingCore.id,
  bookingMode: "request" as const,
  availability: "live" as const,
  supplier: OPERATIONS,
  paymentSettlement: "charge_refund" as const,
  customerCheckout: "direct" as const,
  requiresVerifiedDeparture: true,
  schedulePortSlug: "athens",
  requiredCustomerFields: ["name", "email", "phone"] as const,
  requiredPassengerFields: [] as const,
  capacity: {
    minGuests: 1,
    maxGuestsPerBooking: 8,
    maxGuestsPerBookingSource: "approved" as const,
    supplierGroupSize: null,
    maxGuestsPerGuide: null,
  },
};

/**
 * Athens retail prices approved by Graham on 9 December 2026.
 * 011 is a deliberate premium above the 10 percent rounding rule.
 */
export const ATHENS_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    ...SHARED,
    id: "athens-city-highlights-shore-excursion",
    slug: "athens-city-highlights-shore-excursion",
    name: "Athens Highlights & Free Time in Plaka",
    durationLabel: "5 hours",
    bookingPath: "/book/athens-city-highlights-shore-excursion",
    receivedPath: "/book/athens-city-highlights-shore-excursion/received/",
    confirmedPath: "/book/athens-city-highlights-shore-excursion/received",
    productPath: "/athens-city-highlights-shore-excursion",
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
    customerCancellationParagraph: PLAKA_CANCELLATION,
    cancellationPolicy: { ...POLICY, customerParagraph: PLAKA_CANCELLATION },
    customerMeetingInstructions:
      "Your guide meets you at the cruise ship pier. The drive into Athens is about 30 minutes and is part of the 5 hours. Times are Greece local time and can differ from the time shown on your ship.",
    supplierProductCode: "EUATTCAGRPCTY",
    expectedSupplierCostPerPayingGuestCents: 9899,
    fulfilmentInstruction:
      "Place Athens Highlights & Free Time in Plaka through the existing Shore Excursions Group process. Product code EUATTCAGRPCTY. Expected supplier cost USD 98.99 per person. The SEG standard price to watch is USD 128.99. Flag any invoiced cost above USD 98.99, and flag if the standard price moves above USD 128.99. Selling price USD 109 per person was approved. Expected contribution USD 10.01 per person before payment fees and taxes. Do not put the supplier cost, the standard price, the contribution, or the product code in the customer email. Duration 5 hours. Pickup and return at the cruise ship pier. Read the customer notes for how many Acropolis tickets to reserve. Admission is about EUR 30 per person in cash to the guide and is not in the selling price. Once reserved, those tickets are not refundable, including inside the 14-day free-cancellation window for the excursion itself. Do not tell the guest to buy Acropolis tickets online. Customer cancellation of the excursion is a full refund more than 14 days before the excursion. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put EUATTCAGRPCTY, USD 98.99, USD 128.99, or the USD 10.01 contribution on the customer page.",
      "Acropolis admission is optional and not included. Reserved tickets are not refundable.",
    ],
    supplierReferenceNotes: [
      "SEG listing and product page on 8 December 2026 both showed sale USD 98.99 and struck standard USD 128.99.",
      "Cruise-selection sweep verified 64 calls on 49 dates from 2027-05-05 to 2027-11-10. 2028 was not opened.",
    ],
  },
  {
    ...SHARED,
    id: "athens-full-day-highlights-shore-excursion",
    slug: "athens-full-day-highlights-shore-excursion",
    name: "Athens, Acropolis & Museum",
    durationLabel: "7 hours 30 minutes",
    bookingPath: "/book/athens-full-day-highlights-shore-excursion",
    receivedPath: "/book/athens-full-day-highlights-shore-excursion/received/",
    confirmedPath: "/book/athens-full-day-highlights-shore-excursion/received",
    productPath: "/athens-full-day-highlights-shore-excursion",
    pricing: {
      model: "flat_per_guest",
      currency: "USD",
      pricePerGuest: 251,
      adultAmount: 251,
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
    customerCancellationParagraph: STANDARD,
    cancellationPolicy: { ...POLICY, customerParagraph: STANDARD },
    customerMeetingInstructions:
      "Your guide meets you at the cruise ship pier and returns you there. Times are Greece local time and can differ from the time shown on your ship.",
    supplierProductCode: "EUATINTRO",
    expectedSupplierCostPerPayingGuestCents: 19999,
    fulfilmentInstruction:
      "Place Athens, Acropolis & Museum through the existing Shore Excursions Group process. Product code EUATINTRO. Expected supplier cost USD 199.99 per person. The SEG standard price to watch is USD 269.99. Listing and product page agreed on 8 December 2026. Graham approved USD 251 per person as a deliberate premium above the 10 percent rounding rule. Expected contribution USD 51.01 per person before payment fees and taxes. Monitor SEG price changes and conversion. Flag any invoiced cost above USD 199.99, and flag if the standard price moves above USD 269.99. Do not put the supplier cost, the standard price, the contribution, or the product code in the customer email. Duration 7 hours 30 minutes. Acropolis and Acropolis Museum admission are included. Pickup and return at the cruise ship pier. Not wheelchair accessible. Customer cancellation is a full refund more than 14 days before the excursion. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put EUATINTRO, USD 199.99, USD 269.99, or the USD 51.01 contribution on the customer page.",
      "USD 251 is the approved premium price. Do not reprice it to the rounded USD 220.",
    ],
    supplierReferenceNotes: [
      "SEG listing and product page on 8 December 2026 both showed sale USD 199.99 and struck standard USD 269.99.",
      "Cruise-selection sweep verified 35 calls on 25 dates from 2027-05-05 to 2027-10-26. 2028 was not opened.",
    ],
  },
  {
    ...SHARED,
    id: "cape-sounion-shore-excursion",
    slug: "cape-sounion-shore-excursion",
    name: "Cape Sounion & Temple of Poseidon",
    durationLabel: "4 hours",
    bookingPath: "/book/cape-sounion-shore-excursion",
    receivedPath: "/book/cape-sounion-shore-excursion/received/",
    confirmedPath: "/book/cape-sounion-shore-excursion/received",
    productPath: "/cape-sounion-shore-excursion",
    pricing: {
      model: "flat_per_guest",
      currency: "USD",
      pricePerGuest: 85,
      adultAmount: 85,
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
    customerCancellationParagraph: STANDARD,
    cancellationPolicy: { ...POLICY, customerParagraph: STANDARD },
    customerMeetingInstructions:
      "This excursion does not start at the ship. Take a taxi of about 20 to 30 minutes to the meeting point. The exact place is sent after confirmation. The taxi is not included and is about EUR 20 to 25 per vehicle. The 4 hours start after you arrive. The tour ends back at the coach. Allow the same taxi time to return to the ship. Times are Greece local time and can differ from the time shown on your ship.",
    supplierProductCode: "EUATCSOUNION",
    expectedSupplierCostPerPayingGuestCents: 7699,
    fulfilmentInstruction:
      "Place Cape Sounion & Temple of Poseidon through the existing Shore Excursions Group process. Product code EUATCSOUNION. Expected supplier cost USD 76.99 per person. No separate sale price was shown on 8 December 2026. Selling price USD 85 per person was approved. Expected contribution USD 8.01 per person before payment fees and taxes. Flag any invoiced cost above USD 76.99. Do not put the supplier cost, the contribution, or the product code in the customer email. Duration 4 hours, plus a separate taxi of about 20 to 30 minutes each way, about EUR 20 to 25 per vehicle, which is not included. The supplier page does not confirm Temple of Poseidon admission and does not say the coach returns guests to the ship. Do not promise either. The description ends with a return to the coach. Customer cancellation is a full refund more than 14 days before the excursion. If the excursion cannot be provided, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put EUATCSOUNION, USD 76.99, or the USD 8.01 contribution on the customer page.",
      "Do not state that temple admission is included.",
      "Do not state that the coach returns guests to the ship.",
    ],
    supplierReferenceNotes: [
      "SEG listing and product page on 8 December 2026 both showed USD 76.99 with no separate sale price.",
      "Cruise-selection sweep verified 48 calls on 48 dates from 2027-04-23 to 2027-10-22. 2028 was not opened.",
    ],
  },
];

export function findAthensBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return ATHENS_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
