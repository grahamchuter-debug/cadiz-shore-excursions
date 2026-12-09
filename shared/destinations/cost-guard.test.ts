import assert from "node:assert/strict";
import test from "node:test";
import {
  contributionGuardMessage,
  logCostGuardReview,
  parseSupplierPrices,
  partyEconomics,
  processingFeeCents,
  reviewCostGuard,
  COST_GUARD_CLOSED_MESSAGE,
  DEFAULT_PROCESSING_FEES,
} from "./cost-guard";
import { findBarbadosBookingProduct } from "./barbados-products";
import { ATHENS_BOOKING_PRODUCTS } from "./athens-products";
import { GIBRALTAR_BOOKING_PRODUCTS } from "./gibraltar-products";
import { DUBROVNIK_BOOKING_PRODUCTS } from "./dubrovnik-products";
import { BELFAST_BOOKING_PRODUCTS } from "./belfast-products";
import { AMBER_COVE_BOOKING_PRODUCTS } from "./amber-cove-products";
import { findBarcelonaBookingProduct } from "./barcelona-products";

const ONE = { adults: 1, children: 0, infants: 0 };

test("card fee is the published international rate, with conversion on USD", () => {
  assert.equal(DEFAULT_PROCESSING_FEES.USD.percentageBps, 515);
  assert.equal(DEFAULT_PROCESSING_FEES.USD.fixedCents, 30);
  assert.equal(processingFeeCents(13900, DEFAULT_PROCESSING_FEES.USD), 746);
  assert.equal(DEFAULT_PROCESSING_FEES.GBP.percentageBps, 315);
});

test("turtle guard uses the expected promo cost and the recorded standard-rate approval", () => {
  const product = findBarbadosBookingProduct("swim-with-turtles-tour");
  assert.ok(product);
  assert.equal(product.pricing.adultAmount, 139);
  assert.equal(product.expectedSupplierCostPerPayingGuestCents, 9399);
  assert.equal(product.costGuard?.adultCostCents, 9399);
  const approval = product.costGuard?.commercialOverride;
  assert.equal(approval?.approver, "Graham");
  assert.equal(approval?.date, "2026-12-09");
  assert.equal(approval?.acceptedStandardRateCents, 13899);
  assert.match(approval?.reason ?? "", /93\.99/);
  const guarded = partyEconomics(product, ONE, null);
  assert.equal(guarded.feeCents, 746);
  assert.equal(guarded.costCents, 9399);
  assert.equal(guarded.contributionCents, 3755);
  assert.equal(contributionGuardMessage(product, ONE, null), null);

  const atStandardRate = reviewCostGuard(product, ONE, { adult: 13899, child: 6899 });
  assert.equal(atStandardRate.message, null);
  assert.equal(atStandardRate.overrideApplied, true);
  assert.equal(atStandardRate.priceIncreaseBeyondOverride, false);
  assert.equal(atStandardRate.economics.contributionCents, 3755);
  assert.equal(13900 - 746 - 13899, -745);
  assert.equal(atStandardRate.existingReservations, "unchanged");

  const increase = reviewCostGuard(product, ONE, { adult: 13900, child: 6899 });
  assert.equal(increase.message, COST_GUARD_CLOSED_MESSAGE);
  assert.equal(increase.overrideApplied, false);
  assert.equal(increase.priceIncreaseBeyondOverride, true);
  assert.equal(increase.existingReservations, "unchanged");
});

test("a supplier increase is flagged and an existing reservation cost is not replaced", () => {
  const product = findBarbadosBookingProduct("swim-with-turtles-tour");
  assert.ok(product);
  const warnings: unknown[][] = [];
  const alerts: unknown[][] = [];
  const originalWarn = console.warn;
  const originalError = console.error;
  console.warn = (...args: unknown[]) => {
    warnings.push(args);
  };
  console.error = (...args: unknown[]) => {
    alerts.push(args);
  };
  try {
    logCostGuardReview(product.id, reviewCostGuard(product, ONE, { adult: 13899, child: 6899 }));
    logCostGuardReview(product.id, reviewCostGuard(product, ONE, { adult: 15000, child: 6899 }));
  } finally {
    console.warn = originalWarn;
    console.error = originalError;
  }
  assert.equal(warnings.some((args) => args[0] === "cost_guard_override"), true);
  const alert = alerts.find((args) => args[0] === "ops_alert");
  assert.ok(alert);
  assert.equal((alert[1] as { kind: string }).kind, "supplier_price_above_approved_fallback");
  assert.equal((alert[1] as { existingReservations: string }).existingReservations, "unchanged");
  assert.equal((alert[1] as { liveCostCents: number }).liveCostCents, 15000);
  const storedReservationCost = 9399;
  assert.equal(storedReservationCost, product.expectedSupplierCostPerPayingGuestCents);
  assert.notEqual(storedReservationCost, 15000);
});

test("an unapproved child increase still closes, and other products have no standard-rate override", () => {
  const turtle = findBarbadosBookingProduct("swim-with-turtles-tour");
  const highlights = findBarbadosBookingProduct("highlights-of-barbados");
  assert.equal(
    contributionGuardMessage(turtle!, { adults: 1, children: 1, infants: 0 }, { adult: 9399, child: 20000 }),
    COST_GUARD_CLOSED_MESSAGE,
  );
  assert.equal(highlights?.costGuard?.commercialOverride, undefined);
  assert.equal(contributionGuardMessage(highlights!, ONE, { adult: 12001, child: 6999 }), COST_GUARD_CLOSED_MESSAGE);
  assert.equal(reviewCostGuard(highlights!, ONE, { adult: 12001, child: 6999 }).priceIncreaseBeyondOverride, false);
});

test("known-cost products keep their prices and only a negative after-fee contribution closes", () => {
  const highlights = findBarbadosBookingProduct("highlights-of-barbados");
  const beach = findBarbadosBookingProduct("barbados-beach-day");
  const bajan = findBarbadosBookingProduct("bajan-paradise");
  assert.equal(partyEconomics(highlights!, ONE).contributionCents, 453);
  assert.equal(partyEconomics(beach!, ONE).contributionCents, 280);
  assert.equal(partyEconomics(bajan!, ONE).contributionCents, 448);
  assert.equal(contributionGuardMessage(highlights!, ONE), null);
  assert.equal(contributionGuardMessage(beach!, ONE), null);
  assert.equal(findBarbadosBookingProduct("harrisons-cave-tour")?.costGuard, undefined);
  assert.equal(contributionGuardMessage(findBarbadosBookingProduct("harrisons-cave-tour")!, ONE), null);

  assert.equal(partyEconomics(ATHENS_BOOKING_PRODUCTS[0], ONE).contributionCents, 410);
  assert.equal(partyEconomics(ATHENS_BOOKING_PRODUCTS[1], ONE).contributionCents, 3778);
  assert.equal(partyEconomics(ATHENS_BOOKING_PRODUCTS[2], ONE).contributionCents, 333);
  assert.equal(partyEconomics(GIBRALTAR_BOOKING_PRODUCTS[0], ONE).contributionCents, 2163);
  assert.equal(partyEconomics(DUBROVNIK_BOOKING_PRODUCTS[0], ONE).contributionCents, 362);
  assert.equal(partyEconomics(BELFAST_BOOKING_PRODUCTS[0], ONE).contributionCents, 1963);
  assert.equal(partyEconomics(AMBER_COVE_BOOKING_PRODUCTS[0], ONE).contributionCents, 513);
  for (const product of [
    ...ATHENS_BOOKING_PRODUCTS,
    ...GIBRALTAR_BOOKING_PRODUCTS,
    ...DUBROVNIK_BOOKING_PRODUCTS,
    ...BELFAST_BOOKING_PRODUCTS,
    ...AMBER_COVE_BOOKING_PRODUCTS,
  ]) {
    assert.equal(contributionGuardMessage(product, ONE), null);
    assert.equal(product.pricing.adultAmount! > 0, true);
  }
});

test("beach infants stay priced and highlights infants stay closed", () => {
  const beach = findBarbadosBookingProduct("barbados-beach-day");
  const highlights = findBarbadosBookingProduct("highlights-of-barbados");
  assert.equal(beach?.pricing.infantPricingStatus, "priced");
  assert.equal(highlights?.pricing.infantPricingStatus, "not_sold");
  assert.equal(findBarbadosBookingProduct("harrisons-cave-tour")?.pricing.adultAmount, 142);
  assert.equal(findBarbadosBookingProduct("harrisons-cave-tour")?.cancellationPolicy?.days, 7);
});

test("parser reads the chargeable adult and child prices", () => {
  const html =
    '<span class="tour-price">Price: <span style="text-decoration-line:line-through;">&#36;138.99</span></span> Sale Price: &#36;93.99 ' +
    'Number of Children (Ages 3 to 12) 1 [&#36;68.99]';
  assert.deepEqual(parseSupplierPrices(html), { adultChargeableCents: 9399, childChargeableCents: 6899 });
});

test("Barcelona promo overrides keep 019/021/022 open at the accepted standard rate", () => {
  const city = findBarcelonaBookingProduct("city-highlights");
  const montserrat = findBarcelonaBookingProduct("full-day-barcelona-tours");
  const tapas = findBarcelonaBookingProduct("food-and-tapas");
  const gaudi = findBarcelonaBookingProduct("gaudi-highlights");
  assert.ok(city && montserrat && tapas && gaudi);

  assert.equal(partyEconomics(city, ONE).contributionCents, 323);
  assert.equal(partyEconomics(gaudi, ONE).contributionCents, 708);
  assert.equal(partyEconomics(montserrat, ONE).contributionCents, 935);
  assert.equal(partyEconomics(tapas, ONE).contributionCents, 545);

  for (const product of [city, montserrat, tapas]) {
    const approval = product.costGuard?.commercialOverride;
    assert.equal(approval?.approver, "Graham");
    assert.equal(approval?.date, "2026-12-09");
    const atFallback = reviewCostGuard(product, ONE, {
      adult: approval!.acceptedStandardRateCents,
      child: product.costGuard?.childCostCents ?? null,
    });
    assert.equal(atFallback.message, null);
    assert.equal(atFallback.overrideApplied, true);
    assert.equal(contributionGuardMessage(product, ONE), null);
  }

  assert.equal(city.costGuard?.childCostCents, 6899);
  assert.equal(gaudi.costGuard?.childCostCents, 13199);
  assert.equal(gaudi.costGuard?.commercialOverride, undefined);
  assert.equal(contributionGuardMessage(gaudi, ONE), null);

  const above = reviewCostGuard(city, ONE, { adult: 9900, child: 6899 });
  assert.equal(above.priceIncreaseBeyondOverride, true);
});

test("Barcelona child parser reads Ages 4 to 12 sale rows", () => {
  const html =
    '<span class="tour-price">Price: &#36;98.99</span> Sale Price: &#36;78.99 ' +
    "Number of Children (Ages 4 to 12) 0 1 [&#36;68.99]";
  assert.deepEqual(parseSupplierPrices(html), { adultChargeableCents: 7899, childChargeableCents: 6899 });
});
