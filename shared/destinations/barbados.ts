import type { DestinationBookingCore } from "../world-booking/types";

export const barbadosBookingCore = {
  id: "barbados",
  siteName: "Barbados Shore Excursion",
  siteHostname: "barbadosshoreexcursion.com",
  siteUrl: "https://barbadosshoreexcursion.com",
  bookingEmail: "info@wowatour.com",
  originatingSite: "barbadosshoreexcursion.com",
  originatingPort: "Bridgetown, Barbados",
  bookingRefPrefix: "W2BSE",
  sessionKeyPrefix: "w2-booking",
  sessionKeyVersion: 1,
  currencyCode: "USD",
  bookableWindow: {
    start: "2026-12-09",
    end: "2027-04-30",
  },
  schedulePortSlug: "barbados",
  customShipSlug: "not-listed",
  contactPath: "/contact",
  termsPath: "/terms",
  privacyPath: "/privacy",
} as const satisfies DestinationBookingCore;
