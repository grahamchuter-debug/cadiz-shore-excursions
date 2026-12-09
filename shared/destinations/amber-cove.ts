import type { DestinationBookingCore } from "../world-booking/types";

export const amberCoveBookingCore = {
  id: "ambercove",
  siteName: "Amber Cove Cruise Excursion",
  siteHostname: "ambercovecruiseexcursion.com",
  siteUrl: "https://ambercovecruiseexcursion.com",
  bookingEmail: "info@wowatour.com",
  originatingSite: "ambercovecruiseexcursion.com",
  originatingPort: "Amber Cove, Dominican Republic",
  bookingRefPrefix: "W2POP",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "USD",
  bookableWindow: {
    start: "2026-12-11",
    end: "2027-04-28",
  },
  schedulePortSlug: "amber-cove",
  customShipSlug: "not-listed",
  contactPath: "/damajagua-falls",
  termsPath: "/damajagua-falls",
  privacyPath: "/damajagua-falls",
} as const satisfies DestinationBookingCore;
