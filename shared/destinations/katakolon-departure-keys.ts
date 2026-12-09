/**
 * Katakolon calls verified by Shore Excursions Group cruise selection.
 * Included only when EUKAANCOLYARCHMUS returned the port date as an itinerary object key
 * and published time ashore covers 30 minutes meet + 4h30 tour + 60 minutes return.
 * Activation snapshot: 27 shared departures from 98 checked eligible calls.
 */
export const KATAKOLON_OLYMPIA_MUSEUM_DEPARTURES = [
  { date: "2027-06-09", ship: "MSC Orchestra", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-06-10", ship: "Marella Explorer", arrival: "09:00", shipDeparture: "16:00" },
  { date: "2027-06-12", ship: "Explorer of the Seas", arrival: "08:00", shipDeparture: "17:00" },
  { date: "2027-06-17", ship: "Norwegian Gem", arrival: "07:00", shipDeparture: "17:00" },
  { date: "2027-06-23", ship: "MSC Orchestra", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-08-05", ship: "Marella Explorer", arrival: "09:00", shipDeparture: "16:00" },
  { date: "2027-08-12", ship: "Norwegian Gem", arrival: "07:00", shipDeparture: "17:00" },
  { date: "2027-08-13", ship: "AIDAblu", arrival: "08:00", shipDeparture: "17:00" },
  { date: "2027-08-18", ship: "MSC Orchestra", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-08-31", ship: "Silver Nova", arrival: "07:00", shipDeparture: "18:00" },
  { date: "2027-09-01", ship: "MSC Orchestra", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-09-10", ship: "Norwegian Viva", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-09-14", ship: "Norwegian Gem", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-09-15", ship: "MSC Orchestra", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-09-16", ship: "Seven Seas Mariner", arrival: "08:00", shipDeparture: "17:00" },
  { date: "2027-09-24", ship: "MSC Splendida", arrival: "07:00", shipDeparture: "15:00" },
  { date: "2027-09-29", ship: "MSC Orchestra", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-10-12", ship: "Norwegian Gem", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-10-12", ship: "Seven Seas Mariner", arrival: "10:00", shipDeparture: "18:00" },
  { date: "2027-10-13", ship: "MSC Orchestra", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-10-20", ship: "Explorer of the Seas", arrival: "08:00", shipDeparture: "17:00" },
  { date: "2027-10-20", ship: "MSC Orchestra", arrival: "09:00", shipDeparture: "19:00" },
  { date: "2027-10-20", ship: "Silver Nova", arrival: "08:00", shipDeparture: "19:00" },
  { date: "2027-10-22", ship: "AIDAblu", arrival: "09:00", shipDeparture: "18:00" },
  { date: "2027-10-28", ship: "Brilliance of the Seas", arrival: "11:30", shipDeparture: "21:00" },
  { date: "2027-10-28", ship: "Seven Seas Prestige", arrival: "08:00", shipDeparture: "18:00" },
  { date: "2027-11-10", ship: "Insignia", arrival: "07:00", shipDeparture: "15:00" },
] as const;

export const KATAKOLON_OLYMPIA_MUSEUM_DEPARTURE_KEYS: readonly string[] =
  KATAKOLON_OLYMPIA_MUSEUM_DEPARTURES.map((call) => `${call.date}|${call.ship.toLowerCase()}`);
