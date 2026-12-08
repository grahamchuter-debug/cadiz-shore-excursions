import type { DestinationBookingCore } from "../world-booking/types";

export const laspalmasBookingCore = {
  id: "laspalmas",
  siteName: "Las Palmas Shore Excursions",
  siteHostname: "laspalmasshoreexcursions.com",
  siteUrl: "https://laspalmasshoreexcursions.com",
  bookingEmail: "hello@laspalmasshoreexcursions.com",
  originatingSite: "laspalmasshoreexcursions.com",
  originatingPort: "Las Palmas",
  bookingRefPrefix: "W2LPA",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "EUR",
  bookableWindow: {
    start: "2026-04-01",
    end: "2028-12-31",
  },
  schedulePortSlug: "laspalmas",
  customShipSlug: "not-listed",
  contactPath: "/enquire",
  termsPath: "/terms",
  privacyPath: "/privacy",
} as const satisfies DestinationBookingCore;
