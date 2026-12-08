import type { DestinationBookingCore } from "../world-booking/types";

export const malagaBookingCore = {
  id: "malaga",
  siteName: "Malaga Shore Excursions",
  siteHostname: "malagashoreexcursions.com",
  siteUrl: "https://malagashoreexcursions.com",
  bookingEmail: "hello@malagashoreexcursions.com",
  originatingSite: "malagashoreexcursions.com",
  originatingPort: "Malaga",
  bookingRefPrefix: "W2AGP",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "EUR",
  bookableWindow: {
    start: "2026-04-01",
    end: "2028-12-31",
  },
  schedulePortSlug: "malaga",
  customShipSlug: "not-listed",
  contactPath: "/enquire",
  termsPath: "/terms",
  privacyPath: "/privacy",
} as const satisfies DestinationBookingCore;
