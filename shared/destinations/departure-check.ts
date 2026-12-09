import type { BookingCruiseContext, BookableProductConfig } from "../world-booking/types";
import { verifiedDepartureError } from "./cadiz-departures";
import { AMBER_COVE_DAMAJAGUA_DEPARTURE_KEYS } from "./amber-cove-departure-keys";
import {
  ATHENS_ACROPOLIS_DEPARTURE_KEYS,
  ATHENS_PLAKA_DEPARTURE_KEYS,
  ATHENS_SOUNION_DEPARTURE_KEYS,
} from "./athens-departure-keys";
import { ANTIGUA_EXPERIENCE_DEPARTURE_KEYS } from "./antigua-departure-keys";
import { BELFAST_CAUSEWAY_DEPARTURE_KEYS } from "./belfast-departure-keys";
import { DUBROVNIK_HIGHLIGHTS_DEPARTURE_KEYS } from "./dubrovnik-departure-keys";
import { GIBRALTAR_ROCK_DEPARTURE_KEYS } from "./gibraltar-departure-keys";
import { KIRKWALL_ORKNEY_CHARM_DEPARTURE_KEYS } from "./kirkwall-departure-keys";
import { LASPALMAS_ROQUE_NUBLO_DEPARTURE_KEYS } from "./laspalmas-departure-keys";
import { MALAGA_CAMINITO_DEPARTURE_KEYS } from "./malaga-departure-keys";
import { PALMA_SOLLER_DEPARTURE_KEYS } from "./palma-departure-keys";
import {
  BARBADOS_BAJAN_DEPARTURE_KEYS,
  BARBADOS_BEACH_DEPARTURE_KEYS,
  BARBADOS_CAVE_DEPARTURE_KEYS,
  BARBADOS_HIGHLIGHTS_DEPARTURE_KEYS,
  BARBADOS_TURTLE_DEPARTURE_KEYS,
} from "./barbados-departure-keys";
import { KATAKOLON_OLYMPIA_MUSEUM_DEPARTURE_KEYS } from "./katakolon-departure-keys";
import {
  BARCELONA_CITY_HIGHLIGHTS_DEPARTURE_KEYS,
  BARCELONA_GAUDI_DEPARTURE_KEYS,
  BARCELONA_MONTSERRAT_DEPARTURE_KEYS,
  BARCELONA_TAPAS_DEPARTURE_KEYS,
} from "./barcelona-departure-keys";

export function slugifyShipName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ship";
}

const CLOSED =
  "This ship and date are not open for online booking. Choose a published departure for this excursion. No payment was taken.";

function matchesKey(keys: readonly string[], cruise: Pick<BookingCruiseContext, "date" | "shipName" | "shipSlug">): boolean {
  const name = cruise.shipName.trim().toLowerCase();
  const slug = cruise.shipSlug.trim().toLowerCase();
  return keys.some((item) => {
    const split = item.indexOf("|");
    const date = item.slice(0, split);
    const ship = item.slice(split + 1);
    if (date !== cruise.date) return false;
    const shipSlug = slugifyShipName(ship);
    return ship === name || shipSlug === slug || shipSlug === name;
  });
}

export function departureError(
  product: Pick<BookableProductConfig, "id" | "destinationId" | "requiresVerifiedDeparture">,
  cruise: Pick<BookingCruiseContext, "date" | "shipName" | "shipSlug" | "isCustomShip">,
): string | null {
  if (!product.requiresVerifiedDeparture) return null;
  if (cruise.isCustomShip || cruise.shipSlug === "not-listed") return CLOSED;
  if (product.destinationId === "malaga" && product.id === "caminito-del-rey") {
    return matchesKey(MALAGA_CAMINITO_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "palma" && product.id === "soller-valldemossa") {
    return matchesKey(PALMA_SOLLER_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "laspalmas" && product.id === "gran-canaria-and-roque-nublo") {
    return matchesKey(LASPALMAS_ROQUE_NUBLO_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "kirkwall" && product.id === "orkney-charm-highlights-tour") {
    return matchesKey(KIRKWALL_ORKNEY_CHARM_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "gibraltar" && product.id === "rock-of-gibraltar-tour") {
    return matchesKey(GIBRALTAR_ROCK_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "dubrovnik" && product.id === "dubrovnik-highlights") {
    return matchesKey(DUBROVNIK_HIGHLIGHTS_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "belfast" && product.id === "giants-causeway-from-belfast-cruise-port") {
    return matchesKey(BELFAST_CAUSEWAY_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "antigua" && product.id === "the-antiguan-experience") {
    return matchesKey(ANTIGUA_EXPERIENCE_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "ambercove" && product.id === "damajagua-falls") {
    return matchesKey(AMBER_COVE_DAMAJAGUA_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "athens" && product.id === "athens-city-highlights-shore-excursion") {
    return matchesKey(ATHENS_PLAKA_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "athens" && product.id === "athens-full-day-highlights-shore-excursion") {
    return matchesKey(ATHENS_ACROPOLIS_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "athens" && product.id === "cape-sounion-shore-excursion") {
    return matchesKey(ATHENS_SOUNION_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "barbados" && product.id === "swim-with-turtles-tour") {
    return matchesKey(BARBADOS_TURTLE_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "barbados" && product.id === "highlights-of-barbados") {
    return matchesKey(BARBADOS_HIGHLIGHTS_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "barbados" && product.id === "barbados-beach-day") {
    return matchesKey(BARBADOS_BEACH_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "barbados" && product.id === "bajan-paradise") {
    return matchesKey(BARBADOS_BAJAN_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "barbados" && product.id === "harrisons-cave-tour") {
    return matchesKey(BARBADOS_CAVE_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "katakolon" && product.id === "ancient-olympia-and-museum-tour") {
    return matchesKey(KATAKOLON_OLYMPIA_MUSEUM_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "barcelona" && product.id === "city-highlights") {
    return matchesKey(BARCELONA_CITY_HIGHLIGHTS_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "barcelona" && product.id === "gaudi-highlights") {
    return matchesKey(BARCELONA_GAUDI_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "barcelona" && product.id === "full-day-barcelona-tours") {
    return matchesKey(BARCELONA_MONTSERRAT_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  if (product.destinationId === "barcelona" && product.id === "food-and-tapas") {
    return matchesKey(BARCELONA_TAPAS_DEPARTURE_KEYS, cruise) ? null : CLOSED;
  }
  return verifiedDepartureError(product, cruise);
}
