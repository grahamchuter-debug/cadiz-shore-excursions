import type { BookableProductConfig, DestinationBookingCore } from "../world-booking/types";
import { cadizBookingCore } from "./cadiz";
import { findCadizBookingProduct } from "./cadiz-products";
import { malagaBookingCore } from "./malaga";
import { findMalagaBookingProduct } from "./malaga-products";
import { amberCoveBookingCore } from "./amber-cove";
import { findAmberCoveBookingProduct } from "./amber-cove-products";
import { athensBookingCore } from "./athens";
import { findAthensBookingProduct } from "./athens-products";
import { barbadosBookingCore } from "./barbados";
import { findBarbadosBookingProduct } from "./barbados-products";
import { katakolonBookingCore } from "./katakolon";
import { findKatakolonBookingProduct } from "./katakolon-products";
import { barcelonaBookingCore } from "./barcelona";
import { findBarcelonaBookingProduct } from "./barcelona-products";
import { antiguaBookingCore } from "./antigua";
import { findAntiguaBookingProduct } from "./antigua-products";
import { belfastBookingCore } from "./belfast";
import { findBelfastBookingProduct } from "./belfast-products";
import { dubrovnikBookingCore } from "./dubrovnik";
import { findDubrovnikBookingProduct } from "./dubrovnik-products";
import { gibraltarBookingCore } from "./gibraltar";
import { findGibraltarBookingProduct } from "./gibraltar-products";
import { kirkwallBookingCore } from "./kirkwall";
import { findKirkwallBookingProduct } from "./kirkwall-products";
import { laspalmasBookingCore } from "./laspalmas";
import { findLaspalmasBookingProduct } from "./laspalmas-products";
import { palmaBookingCore } from "./palma";
import { findPalmaBookingProduct } from "./palma-products";

export function findBookingProduct(slugOrId: string): BookableProductConfig | undefined {
  return (
    findCadizBookingProduct(slugOrId) ??
    findMalagaBookingProduct(slugOrId) ??
    findPalmaBookingProduct(slugOrId) ??
    findLaspalmasBookingProduct(slugOrId) ??
    findKirkwallBookingProduct(slugOrId) ??
    findGibraltarBookingProduct(slugOrId) ??
    findDubrovnikBookingProduct(slugOrId) ??
    findBelfastBookingProduct(slugOrId) ??
    findAntiguaBookingProduct(slugOrId) ??
    findAmberCoveBookingProduct(slugOrId) ??
    findAthensBookingProduct(slugOrId) ??
    findBarbadosBookingProduct(slugOrId) ??
    findKatakolonBookingProduct(slugOrId) ??
    findBarcelonaBookingProduct(slugOrId)
  );
}

export function bookingCoreFor(product: Pick<BookableProductConfig, "destinationId">): DestinationBookingCore {
  if (product.destinationId === "malaga") return malagaBookingCore;
  if (product.destinationId === "palma") return palmaBookingCore;
  if (product.destinationId === "laspalmas") return laspalmasBookingCore;
  if (product.destinationId === "kirkwall") return kirkwallBookingCore;
  if (product.destinationId === "gibraltar") return gibraltarBookingCore;
  if (product.destinationId === "dubrovnik") return dubrovnikBookingCore;
  if (product.destinationId === "belfast") return belfastBookingCore;
  if (product.destinationId === "antigua") return antiguaBookingCore;
  if (product.destinationId === "ambercove") return amberCoveBookingCore;
  if (product.destinationId === "athens") return athensBookingCore;
  if (product.destinationId === "barbados") return barbadosBookingCore;
  if (product.destinationId === "katakolon") return katakolonBookingCore;
  if (product.destinationId === "barcelona") return barcelonaBookingCore;
  return cadizBookingCore;
}

export function checkoutReturnOrigin(product: Pick<BookableProductConfig, "destinationId">, cadizSiteBaseUrl: string): string {
  if (product.destinationId === "cadiz") return cadizSiteBaseUrl.replace(/\/$/, "");
  return bookingCoreFor(product).siteUrl.replace(/\/$/, "");
}

/** Null when this product may start Stripe Checkout. */
export function checkoutClosedReason(product: BookableProductConfig): string | null {
  if (product.id === "orkney-charm-highlights-tour") {
    if (
      product.availability !== "live" ||
      product.pricing.pricingNeedsConfirmation ||
      product.pricing.adultAmount <= 0
    ) {
      return "Reservations are not open. The selling price, cancellation terms and the day's vehicle capacity are still to be confirmed. No payment was taken.";
    }
  }
  if (product.availability === "live") return null;
  if (product.id === "caminito-del-rey") {
    return "Card payment is not open yet. It opens when resale permission and the cancellation terms are confirmed. The €95 selling price is already set. No payment was taken.";
  }
  return "Card payment is not open for this excursion yet. No payment was taken.";
}
