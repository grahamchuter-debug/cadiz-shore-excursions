import assert from "node:assert/strict";
import test from "node:test";
import { checkoutClosedReason, findBookingProduct } from "./catalogue";
import { departureError } from "./departure-check";
import { BELFAST_CAUSEWAY_DEPARTURES, BELFAST_CAUSEWAY_DEPARTURE_KEYS } from "./belfast-departure-keys";
import { DUBROVNIK_HIGHLIGHTS_DEPARTURE_KEYS } from "./dubrovnik-departure-keys";
import { GIBRALTAR_ROCK_DEPARTURE_KEYS } from "./gibraltar-departure-keys";
import { KIRKWALL_ORKNEY_CHARM_DEPARTURE_KEYS } from "./kirkwall-departure-keys";
import { destinationBrandFromCore, requestedCustomerEmail, supplierRequestEmail } from "../world-booking/communications";
import { gibraltarBookingCore } from "./gibraltar";
import { calculateBookingQuote } from "../world-booking/pricing";

const cruise = {
  date: "2027-01-13",
  shipName: "AIDAmar",
  shipSlug: "aidamar",
  isCustomShip: false,
};

test("Caminito accepts one of the 40 compatible calls and is open for payment", () => {
  const product = findBookingProduct("caminito-del-rey");
  assert.ok(product);
  assert.equal(product.availability, "live");
  assert.equal(checkoutClosedReason(product), null);
  assert.equal(departureError(product, cruise), null);
  assert.match(departureError(product, { ...cruise, shipName: "Unknown Ship", shipSlug: "unknown-ship" }) ?? "", /not open/);
  assert.equal(calculateBookingQuote(product, { adults: 2, children: 0, infants: 0 }).amountCents, 19000);
});

test("Palma checkout is open only for an approved call and prices the party", () => {
  const product = findBookingProduct("soller-valldemossa");
  assert.ok(product);
  assert.equal(checkoutClosedReason(product), null);
  assert.equal(product.availability, "live");
  assert.equal(departureError(product, { ...cruise, date: "2027-02-02", shipName: "Costa Toscana", shipSlug: "costa-toscana" }), null);
  assert.notEqual(departureError(product, cruise), null);
  const quote = calculateBookingQuote(product, { adults: 2, children: 1, infants: 1 });
  assert.equal(quote.amountCents, 89 * 2 * 100 + 55 * 100);
});

test("Roque Nublo is open for the one compatible Las Palmas call", () => {
  const product = findBookingProduct("gran-canaria-and-roque-nublo");
  assert.ok(product);
  assert.equal(product.availability, "live");
  assert.equal(checkoutClosedReason(product), null);
  assert.equal(departureError(product, { ...cruise, date: "2027-01-18", shipName: "AIDAprima", shipSlug: "aidaprima" }), null);
  assert.match(departureError(product, cruise) ?? "", /not open/);
  const quote = calculateBookingQuote(product, { adults: 2, children: 1, infants: 0 });
  assert.equal(quote.amountCents, 53 * 2 * 100 + 31 * 100);
});

test("Kirkwall is open at £197 for named calls and shares guides across ships", () => {
  const product = findBookingProduct("orkney-charm-highlights-tour");
  assert.ok(product);
  assert.equal(product.availability, "live");
  assert.equal(product.customerCheckout, "direct");
  assert.equal(checkoutClosedReason(product), null);
  assert.equal(KIRKWALL_ORKNEY_CHARM_DEPARTURE_KEYS.length, 283);
  const sol = { date: "2027-04-14", shipName: "AIDAsol", shipSlug: "aidasol", isCustomShip: false };
  const ambience = { ...sol, shipName: "Ambience", shipSlug: "ambience" };
  assert.equal(departureError(product, sol), null);
  assert.equal(departureError(product, ambience), null);
  assert.match(departureError(product, { ...sol, shipName: "Unknown Ship", shipSlug: "unknown-ship" }) ?? "", /not open/);
  assert.equal(product.capacity.maxGuestsPerBooking, 6);
  const quote = calculateBookingQuote(product, { adults: 2, children: 0, infants: 0 });
  assert.equal(quote.pricingNeedsConfirmation, false);
  assert.equal(quote.amountCents, 39400);
  assert.equal(quote.currency, "GBP");
});

test("Gibraltar Rock is open at £69 for the 209 compatible calls", () => {
  const product = findBookingProduct("rock-of-gibraltar-tour");
  assert.ok(product);
  assert.equal(product.availability, "live");
  assert.equal(product.customerCheckout, "direct");
  assert.equal(product.durationLabel, "1 hour 45 minutes");
  assert.equal(checkoutClosedReason(product), null);
  assert.equal(GIBRALTAR_ROCK_DEPARTURE_KEYS.length, 209);
  const call = {
    date: "2026-12-09",
    shipName: "Celestyal Discovery",
    shipSlug: "celestyal-discovery",
    isCustomShip: false,
  };
  assert.equal(departureError(product, call), null);
  assert.match(departureError(product, { ...call, shipName: "Unknown Ship", shipSlug: "unknown-ship" }) ?? "", /not open/);
  assert.match(departureError(product, { ...call, isCustomShip: true, shipSlug: "not-listed" }) ?? "", /not open/);
  const quote = calculateBookingQuote(product, { adults: 2, children: 0, infants: 0 });
  assert.equal(quote.currency, "GBP");
  assert.equal(quote.amountCents, 13800);
  const brand = destinationBrandFromCore(gibraltarBookingCore);
  const customer = requestedCustomerEmail({
    reference: "W2GIB-TEST",
    product,
    cruise: { ...call, cruiseLine: "", scheduleMatched: true },
    guests: { adults: 2, children: 0, infants: 0 },
    amountLabel: "£138",
    brand,
  });
  const customerText = customer.bodyLines.join("\n");
  assert.match(customerText, /Duration: 1 hour 45 minutes/);
  assert.match(customerText, /more than 14 days before the excursion/);
  assert.doesNotMatch(customerText, /Blands|£45|£55/);
  const ops = supplierRequestEmail({
    reference: "W2GIB-TEST",
    product,
    cruise: { ...call, cruiseLine: "", scheduleMatched: true },
    guests: { adults: 2, children: 0, infants: 0 },
    customer: { name: "Alex Traveller", email: "alex@example.com", phone: "+447700900123" },
  });
  assert.match(ops.body, /Gibraltar Shore Excursion: The Original Rock, Shop & Caves Tour/);
  assert.match(ops.body, /travel@blandstravel.com/);
  assert.match(ops.body, /£45 per person/);
  assert.match(ops.subject, /Gibraltar/);
});

test("Dubrovnik Highlights is open at €142 for the compatible calls", () => {
  const product = findBookingProduct("dubrovnik-highlights");
  assert.ok(product);
  assert.equal(product.availability, "live");
  assert.equal(product.customerCheckout, "direct");
  assert.equal(product.durationLabel, "4 hours");
  assert.equal(checkoutClosedReason(product), null);
  assert.equal(DUBROVNIK_HIGHLIGHTS_DEPARTURE_KEYS.length, 225);
  const call = {
    date: "2027-03-23",
    shipName: "Azamara Onward",
    shipSlug: "azamara-onward",
    isCustomShip: false,
  };
  assert.equal(departureError(product, call), null);
  assert.match(departureError(product, { ...call, date: "2028-06-01" }) ?? "", /not open/);
  const quote = calculateBookingQuote(product, { adults: 2, children: 0, infants: 0 });
  assert.equal(quote.currency, "EUR");
  assert.equal(quote.amountCents, 28400);
  const ops = supplierRequestEmail({
    reference: "W2DBV-TEST",
    product,
    cruise: { ...call, cruiseLine: "", scheduleMatched: true },
    guests: { adults: 1, children: 0, infants: 0 },
    customer: { name: "Alex Traveller", email: "alex@example.com", phone: "+447700900123" },
  });
  assert.match(ops.body, /EUDVHIGHOF/);
  assert.match(ops.body, /€11\.18/);
  assert.match(ops.subject, /Dubrovnik/);
});

test("Belfast Giant's Causeway is open at £69 with a 48-hour cancellation", () => {
  const product = findBookingProduct("giants-causeway-from-belfast-cruise-port");
  assert.ok(product);
  assert.equal(product.availability, "live");
  assert.equal(product.customerCheckout, "direct");
  assert.equal(checkoutClosedReason(product), null);
  assert.equal(BELFAST_CAUSEWAY_DEPARTURE_KEYS.length, 137);
  for (const call of BELFAST_CAUSEWAY_DEPARTURES) {
    const [hours, minutes] = call.arrival.split(":").map(Number);
    const arrival = hours * 60 + minutes;
    const start = arrival <= 8 * 60 ? 8 * 60 + 30 : arrival + 30;
    const label = `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`;
    assert.equal(call.start, label);
    const [shipHours, shipMinutes] = call.shipDeparture.split(":").map(Number);
    let ship = shipHours * 60 + shipMinutes;
    if (ship <= arrival) ship += 24 * 60;
    assert.ok(ship - start >= 8 * 60);
  }
  const call = {
    date: "2027-04-04",
    shipName: "Majestic Princess",
    shipSlug: "majestic-princess",
    isCustomShip: false,
  };
  assert.equal(departureError(product, call), null);
  assert.match(departureError(product, { ...call, date: "2027-07-30", shipName: "Seven Seas Splendor", shipSlug: "seven-seas-splendor" }) ?? "", /not open/);
  const quote = calculateBookingQuote(product, { adults: 2, children: 0, infants: 0 });
  assert.equal(quote.currency, "GBP");
  assert.equal(quote.amountCents, 13800);
  const brand = destinationBrandFromCore({
    siteName: "Belfast Cruise Excursions",
    siteUrl: "https://belfastcruiseexcursions.com",
    bookingEmail: "info@wowatour.com",
    contactPath: "/enquire/",
  });
  const customer = requestedCustomerEmail({
    reference: "W2BFS-TEST",
    product,
    cruise: { ...call, cruiseLine: "", scheduleMatched: true },
    guests: { adults: 2, children: 0, infants: 0 },
    amountLabel: "£138",
    customerName: "Alex Traveller",
    brand,
  });
  const customerText = customer.bodyLines.join("\n");
  assert.match(customerText, /48 hours before the excursion/);
  assert.match(customerText, /does not dock in Belfast/);
  assert.match(customerText, /Departure: 08:30 Belfast time/);
  assert.match(customerText, /1 hour 30 minutes at the Giant's Causeway/);
  assert.doesNotMatch(customerText, /14 days|£47|£22|Odyssey/);
  const ops = supplierRequestEmail({
    reference: "W2BFS-TEST",
    product,
    cruise: { ...call, cruiseLine: "", scheduleMatched: true },
    guests: { adults: 2, children: 0, infants: 0 },
    customer: { name: "Alex Traveller", email: "alex@example.com", phone: "+447700900123" },
  });
  assert.match(ops.body, /£47 per person/);
  assert.match(ops.body, /£22 per person/);
  assert.match(ops.body, /Odyssey Coach Tours/);
  assert.match(ops.body, /08:30 Belfast time/);
  assert.match(ops.body, /24 hours/);
  assert.match(ops.subject, /Belfast/);
});

test("Cádiz Seville checkout is unchanged and still live", () => {
  const product = findBookingProduct("seville-on-your-own");
  assert.ok(product);
  assert.equal(product.availability, "live");
  assert.equal(checkoutClosedReason(product), null);
  assert.equal(product.pricing.pricePerGuest, 98);
});

test("Barcelona 019–022 are live with Graham retail, child prices, and verified-departure gates", () => {
  const city = findBookingProduct("city-highlights");
  const gaudi = findBookingProduct("gaudi-highlights");
  const montserrat = findBookingProduct("full-day-barcelona-tours");
  const tapas = findBookingProduct("food-and-tapas");
  assert.ok(city && gaudi && montserrat && tapas);
  assert.equal(city.availability, "live");
  assert.equal(gaudi.availability, "live");
  assert.equal(montserrat.availability, "live");
  assert.equal(tapas.availability, "enquiryOnly");
  assert.equal(checkoutClosedReason(city), null);
  assert.match(checkoutClosedReason(tapas) ?? "", /not open/);
  assert.equal(city.pricing.adultAmount, 87);
  assert.equal(city.pricing.childAmount, 76);
  assert.equal(gaudi.pricing.adultAmount, 187);
  assert.equal(gaudi.pricing.childAmount, 146);
  assert.equal(montserrat.pricing.adultAmount, 240);
  assert.equal(montserrat.pricing.infantAmount, 0);
  assert.equal(montserrat.pricing.infantPricingStatus, "priced");
  assert.deepEqual(montserrat.requiredPassengerFields, ["fullName"]);
  assert.equal(tapas.pricing.adultAmount, 141);
  assert.equal(tapas.minimumAge, 14);
  assert.equal(tapas.pricing.childPricingStatus, "not_sold");
  assert.equal(city.cancellationPolicy?.days, 14);
  assert.equal(gaudi.cancellationPolicy?.days, 14);
  assert.match(gaudi.customerCancellationParagraph ?? "", /more than 14 days/);
  assert.doesNotMatch(gaudi.customerCancellationParagraph ?? "", /ticket|non-refundable once/i);
  assert.equal(
    departureError(city, {
      date: "2026-12-12",
      shipName: "MSC Euribia",
      shipSlug: "msc-euribia",
      isCustomShip: false,
    }),
    null,
  );
  assert.equal(
    departureError(gaudi, {
      date: "2027-04-15",
      shipName: "MSC Fantasia",
      shipSlug: "msc-fantasia",
      isCustomShip: false,
    }),
    null,
  );
  assert.equal(
    departureError(montserrat, {
      date: "2026-12-12",
      shipName: "Mein Schiff 4",
      shipSlug: "mein-schiff-4",
      isCustomShip: false,
    }),
    null,
  );
  // 022: cruise-selection sweep found no buffer-compatible itinerary clocks (evening 5:30 PM
  // slots miss all-aboard). Keep the product live but every call closed until inventory appears.
  assert.match(departureError(tapas, cruise) ?? "", /not open/);
  assert.match(departureError(city, cruise) ?? "", /not open/);
  const cityQuote = calculateBookingQuote(city, { adults: 2, children: 1, infants: 0 });
  assert.equal(cityQuote.amountCents, 87 * 2 * 100 + 76 * 100);
  const montQuote = calculateBookingQuote(montserrat, { adults: 2, children: 0, infants: 1 });
  assert.equal(montQuote.amountCents, 240 * 2 * 100);
  assert.equal(montQuote.breakdown.infants.count, 1);
  assert.equal(montQuote.partySize, 3);
});
