import type { DestinationBookingCore } from "../world-booking/types";

export const belfastBookingCore = {
  id: "belfast",
  siteName: "Belfast Cruise Excursions",
  siteHostname: "belfastcruiseexcursions.com",
  siteUrl: "https://belfastcruiseexcursions.com",
  bookingEmail: "info@wowatour.com",
  originatingSite: "belfastcruiseexcursions.com",
  originatingPort: "Belfast",
  bookingRefPrefix: "W2BFS",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "GBP",
  bookableWindow: {
    start: "2027-04-04",
    end: "2028-11-06",
  },
  schedulePortSlug: "belfast",
  customShipSlug: "not-listed",
  contactPath: "/enquire/",
  termsPath: "/enquire/",
  privacyPath: "/enquire/",
} as const satisfies DestinationBookingCore;
