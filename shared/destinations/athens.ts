import type { DestinationBookingCore } from "../world-booking/types";

export const athensBookingCore = {
  id: "athens",
  siteName: "Athens Cruise Excursions",
  siteHostname: "athenscruiseexcursions.com",
  siteUrl: "https://athenscruiseexcursions.com",
  bookingEmail: "info@wowatour.com",
  originatingSite: "athenscruiseexcursions.com",
  originatingPort: "Piraeus, Athens",
  bookingRefPrefix: "W2ATH",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "USD",
  bookableWindow: {
    start: "2027-04-23",
    end: "2027-11-10",
  },
  schedulePortSlug: "athens",
  customShipSlug: "not-listed",
  contactPath: "/athens-city-highlights-shore-excursion",
  termsPath: "/terms",
  privacyPath: "/privacy",
} as const satisfies DestinationBookingCore;
