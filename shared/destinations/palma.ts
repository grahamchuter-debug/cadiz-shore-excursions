import type { DestinationBookingCore } from "../world-booking/types";

export const palmaBookingCore = {
  id: "palma",
  siteName: "Palma Shore Excursions",
  siteHostname: "palmashoreexcursions.com",
  siteUrl: "https://palmashoreexcursions.com",
  bookingEmail: "hello@palmashoreexcursions.com",
  originatingSite: "palmashoreexcursions.com",
  originatingPort: "Palma",
  bookingRefPrefix: "W2PMI",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "EUR",
  bookableWindow: {
    start: "2026-04-01",
    end: "2028-12-31",
  },
  schedulePortSlug: "palma",
  customShipSlug: "not-listed",
  contactPath: "/enquire",
  termsPath: "/terms",
  privacyPath: "/privacy",
} as const satisfies DestinationBookingCore;
