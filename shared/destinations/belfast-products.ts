import type { BookableProductConfig } from "../world-booking/types";
import { belfastBookingCore } from "./belfast";

const OPERATIONS = {
  id: "wow-a-tour-operations",
  displayName: "Wow A Tour",
  notificationEmail: "info@wowatour.com",
  routingStatus: "production_ready" as const,
};

/**
 * Giant's Causeway, Antrim Coast and Belfast. £69 per person.
 * Customer cancellation is 48 hours, not the shared 14-day sentence.
 * Odyssey cost and the contribution stay in this fulfilment instruction.
 */
export const BELFAST_BOOKING_PRODUCTS: readonly BookableProductConfig[] = [
  {
    id: "giants-causeway-from-belfast-cruise-port",
    destinationId: belfastBookingCore.id,
    slug: "giants-causeway-from-belfast-cruise-port",
    name: "Giant's Causeway, Antrim Coast & Belfast City Tour",
    durationLabel: "Full day · 1 hour 30 minutes at the Giant's Causeway, 1 hour in Ballycastle",
    bookingMode: "request",
    availability: "live",
    bookingPath: "/book/giants-causeway-from-belfast-cruise-port/",
    receivedPath: "/book/giants-causeway-from-belfast-cruise-port/received/",
    confirmedPath: "/book/giants-causeway-from-belfast-cruise-port/received/",
    productPath: "/giants-causeway-from-belfast-cruise-port/",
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
    customerCancellationParagraph:
      "You can cancel for a full refund until 48 hours before the excursion. After that, the payment is not refunded, unless your cruise ship does not dock in Belfast or we cannot provide the excursion.",
    cancellationPolicy: {
      kind: "hours_before_reference",
      hours: 48,
      reference: "excursion_start",
      timeZone: "Europe/London",
      customerParagraph:
        "You can cancel for a full refund until 48 hours before the excursion. After that, the payment is not refunded, unless your cruise ship does not dock in Belfast or we cannot provide the excursion.",
      supplierBufferNote:
        "Odyssey can cancel without charge until 24 hours before departure; the customer window is 48 hours.",
    },
    expectedSupplierCostPerPayingGuestCents: 4700,
    requiresVerifiedDeparture: true,
    supplierProductCode: "BFS-CAUSEWAY",
    schedulePortSlug: "belfast",
    fulfilmentInstruction:
      "Place this with Odyssey Coach Tours (Jim), the established supplier for this excursion. Coach leaves Belfast Cruise Port at the Departure time in this email: 08:30 when the ship arrives at 08:00 or earlier, otherwise 30 minutes after the published arrival. Supplier cost is £47 per person, invoiced monthly after completed departures and paid by bank transfer. Do not send Jim the £69 selling price or the £22 contribution. The contribution is £22 per person before fees and taxes. Odyssey can cancel without charge until 24 hours before departure; the customer window is 48 hours, which leaves that one-day buffer. If the customer's ship does not dock in Belfast, refund the customer in full. If Odyssey cannot provide the excursion, decline the booking so the card is refunded in full. The supplier portal is not live for Jim, so email him from info@wowatour.com for a new booking and for a cancellation. Pickup is at Belfast Cruise Port: guests turn right from the Welcome Tent and meet the guides in blue jackets. The published itinerary is 1 hour 30 minutes at the Giant's Causeway and 1 hour in Ballycastle, plus Dunluce Castle, the Antrim Coast and a Belfast city tour. National Trust visitor-centre entry, lunch and Carrick-a-Rede admission are not included. Payment received is not supplier confirmation.",
    pendingCommercialRules: [
      "Do not put the £47 cost, the £22 contribution, or Odyssey's invoice terms on the customer page.",
      "Do not describe a sailing as guaranteed. A ship that does not dock is refunded in full.",
    ],
    supplierReferenceNotes: [
      "Odyssey's public page also mentions a 7-day customer window. The confirmed supplier window for this account is 24 hours, and the customer window is 48 hours.",
    ],
  },
];

export function findBelfastBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  const key = slugOrId.trim();
  return BELFAST_BOOKING_PRODUCTS.find((product) => product.slug === key || product.id === key);
}
