import type { DestinationBookingCore } from "../world-booking/types";

export const antiguaBookingCore = {
  id: "antigua",
  siteName: "Antigua Shore Excursion",
  siteHostname: "antiguashoreexcursion.com",
  siteUrl: "https://antiguashoreexcursion.com",
  bookingEmail: "info@wowatour.com",
  originatingSite: "antiguashoreexcursion.com",
  originatingPort: "St John's, Antigua",
  bookingRefPrefix: "W2ANU",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "USD",
  bookableWindow: {
    start: "2026-12-10",
    end: "2028-12-21",
  },
  schedulePortSlug: "antigua",
  customShipSlug: "not-listed",
  contactPath: "/contact/",
  termsPath: "/terms/",
  privacyPath: "/privacy/",
} as const satisfies DestinationBookingCore;
