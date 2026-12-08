import type { DestinationBookingCore } from "../world-booking/types";

export const gibraltarBookingCore = {
  id: "gibraltar",
  siteName: "Gibraltar Shore Excursions",
  siteHostname: "gibraltarshoreexcursions.com",
  siteUrl: "https://gibraltarshoreexcursions.com",
  bookingEmail: "info@wowatour.com",
  originatingSite: "gibraltarshoreexcursions.com",
  originatingPort: "Gibraltar",
  bookingRefPrefix: "W2GIB",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "GBP",
  bookableWindow: {
    start: "2026-12-09",
    end: "2028-12-31",
  },
  schedulePortSlug: "gibraltar",
  customShipSlug: "not-listed",
  contactPath: "/",
  termsPath: "/",
  privacyPath: "/",
} as const satisfies DestinationBookingCore;
