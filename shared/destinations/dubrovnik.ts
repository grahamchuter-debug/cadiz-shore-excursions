import type { DestinationBookingCore } from "../world-booking/types";

export const dubrovnikBookingCore = {
  id: "dubrovnik",
  siteName: "Dubrovnik Shore Excursions",
  siteHostname: "dubrovnikshoreexcursion.com",
  siteUrl: "https://dubrovnikshoreexcursion.com",
  bookingEmail: "hello@dubrovnikshoreexcursion.com",
  originatingSite: "dubrovnikshoreexcursion.com",
  originatingPort: "Dubrovnik (Gruž)",
  bookingRefPrefix: "W2DBV",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "EUR",
  bookableWindow: {
    start: "2027-03-23",
    end: "2027-12-04",
  },
  schedulePortSlug: "dubrovnik",
  customShipSlug: "not-listed",
  contactPath: "/enquire/",
  termsPath: "/terms/",
  privacyPath: "/privacy/",
} as const satisfies DestinationBookingCore;
