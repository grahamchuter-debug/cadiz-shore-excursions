import type { DestinationBookingCore } from "../world-booking/types";

export const katakolonBookingCore = {
  id: "katakolon",
  siteName: "Katakolon Shore Excursions",
  siteHostname: "katakolonshoreexcursions.com",
  siteUrl: "https://katakolonshoreexcursions.com",
  bookingEmail: "info@wowatour.com",
  originatingSite: "katakolonshoreexcursions.com",
  originatingPort: "Katakolon",
  bookingRefPrefix: "W2KAO",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "USD",
  bookableWindow: {
    start: "2026-12-09",
    end: "2027-12-31",
  },
  schedulePortSlug: "katakolon",
  customShipSlug: "not-listed",
  contactPath: "/shore-excursions/ancient-olympia-and-museum-tour",
  termsPath: "/terms",
  privacyPath: "/privacy",
} as const satisfies DestinationBookingCore;
