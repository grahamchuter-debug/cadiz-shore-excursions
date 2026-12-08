import type { DestinationBookingCore } from "../world-booking/types";

export const kirkwallBookingCore = {
  id: "kirkwall",
  siteName: "Kirkwall Shore Excursions",
  siteHostname: "kirkwallshoreexcursions.com",
  siteUrl: "https://kirkwallshoreexcursions.com",
  bookingEmail: "hello@kirkwallshoreexcursions.com",
  originatingSite: "kirkwallshoreexcursions.com",
  originatingPort: "Kirkwall",
  bookingRefPrefix: "W2KOI",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "GBP",
  bookableWindow: {
    start: "2027-03-18",
    end: "2028-10-20",
  },
  schedulePortSlug: "kirkwall",
  customShipSlug: "not-listed",
  contactPath: "/enquire",
  termsPath: "/terms",
  privacyPath: "/privacy",
} as const satisfies DestinationBookingCore;
