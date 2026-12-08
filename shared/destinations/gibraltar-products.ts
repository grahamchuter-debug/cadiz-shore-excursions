import type { BookableProductConfig } from "../world-booking/types";
import { gibraltarBookingCore } from "./gibraltar";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

/**
 * Rock, Shop & Caves. £69 per person.
 * Free cancellation uses the shared direct checkout: more than 14 days before the excursion.
 * Blands Travel is first choice. Costs stay in the fulfilment email.
 */
export const GIBRALTAR_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    id: "rock-of-gibraltar-tour",
    destinationId: gibraltarBookingCore.id,
    slug: "rock-of-gibraltar-tour",
    name: "Gibraltar Shore Excursion: The Original Rock, Shop & Caves Tour",
    durationLabel: "1 hour 45 minutes",
    bookingMode: "request",
    availability: "live",
    bookingPath: "/book/rock-of-gibraltar-tour/",
    receivedPath: "/book/rock-of-gibraltar-tour/received/",
    confirmedPath: "/book/rock-of-gibraltar-tour/received/",
    productPath: "/rock-of-gibraltar-tour",
    pricing: {
      model: "flat_per_guest",
      currency: "GBP",
      pricePerGuest: 69,
      adultAmount: 69,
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
      timeZone: "Europe/Gibraltar",
      customerParagraph:
        "You can cancel for a full refund more than 14 days before the excursion. From 14 days before the excursion, the payment is not refunded, unless we cannot provide it.",
    },
    expectedSupplierCostPerPayingGuestCents: 4500,
    requiresVerifiedDeparture: true,
    supplierProductCode: "GIB-ROCK-CAVES",
    schedulePortSlug: "gibraltar",
    fulfilmentInstruction:
      "Book Blands Travel by email from info@wowatour.com to travel@blandstravel.com. Use the exact product name Gibraltar Shore Excursion: The Original Rock, Shop & Caves Tour. Include the cruise ship, date, passenger numbers, lead passenger name, phone, email and this booking reference. Blands cost is £45 per person. Selling price is £69 per person, so the contribution is £24 per person when Blands is used. If Blands cannot provide the equivalent excursion, check the two existing backup suppliers at £55 per person. The contribution is then £14 per person. Record the supplier actually used and the actual contribution in the back office. Do not put supplier names, supplier cost or contribution in the customer email. The tour is 1 hour 45 minutes. Customer cancellation is a full refund more than 14 days before the excursion, and the payment is not refunded from 14 days before. If none of the suppliers can fulfil the reservation, decline the booking so the card is refunded in full. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not describe availability as guaranteed. Supplier availability is checked after payment.",
      "Do not put Blands, the backup suppliers, or the £45 and £55 costs on the customer page.",
    ],
    supplierReferenceNotes: [
      "Ships in port at 08:00 or before meet at 08:30 at the cruise-terminal coach park. The customer message for a 12:30 start was not supplied, so do not invent it.",
    ],
  },
];

export function findGibraltarBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return GIBRALTAR_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
