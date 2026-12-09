import type { DestinationBookingCore } from "../world-booking/types";

export const barcelonaBookingCore = {
  id: "barcelona",
  siteName: "Barcelona Shore Excursion",
  siteHostname: "barcelonashoreexcursion.com",
  siteUrl: "https://barcelonashoreexcursion.com",
  bookingEmail: "info@wowatour.com",
  originatingSite: "barcelonashoreexcursion.com",
  originatingPort: "Barcelona",
  bookingRefPrefix: "W2BCN",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "USD",
  bookableWindow: {
    start: "2026-12-10",
    end: "2027-12-31",
  },
  schedulePortSlug: "barcelona",
  customShipSlug: "not-listed",
  contactPath: "/shore-excursions/city-highlights",
  termsPath: "/terms",
  privacyPath: "/privacy",
} as const satisfies DestinationBookingCore;
