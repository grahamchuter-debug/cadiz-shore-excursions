import assert from "node:assert/strict";
import test from "node:test";
import {
  contributionGuardMessage,
  parseSupplierPrices,
  partyEconomics,
  processingFeeCents,
  COST_GUARD_CLOSED_MESSAGE,
  DEFAULT_PROCESSING_FEES,
} from "./cost-guard";
import { findBarbadosBookingProduct } from "./barbados-products";
import { ATHENS_BOOKING_PRODUCTS } from "./athens-products";
import { GIBRALTAR_BOOKING_PRODUCTS } from "./gibraltar-products";
import { DUBROVNIK_BOOKING_PRODUCTS } from "./dubrovnik-products";
import { BELFAST_BOOKING_PRODUCTS } from "./belfast-products";
import { AMBER_COVE_BOOKING_PRODUCTS } from "./amber-cove-products";

const ONE = { adults: 1, children: 0, infants: 0 };

test("card fee is the published international rate, with conversion on USD", () => {
  assert.equal(DEFAULT_PROCESSING_FEES.USD.percentageBps, 515);
  assert.equal(DEFAULT_PROCESSING_FEES.USD.fixedCents, 30);
  assert.equal(processingFeeCents(13900, DEFAULT_PROCESSING_FEES.USD), 746);
  assert.equal(DEFAULT_PROCESSING_FEES.GBP.percentageBps, 315);
});

test("turtle after fees: promo cost still contributes, list cost closes the booking", () => {
  const product = findBarbadosBookingProduct("swim-with-turtles-tour");
  assert.ok(product);
  assert.equal(product.pricing.adultAmount, 139);
  const guarded = partyEconomics(product, ONE, null);
  assert.equal(guarded.feeCents, 746);
  assert.equal(guarded.costCents, 13899);
  assert.equal(guarded.contributionCents, -745);
  assert.equal(contributionGuardMessage(product, ONE, null), COST_GUARD_CLOSED_MESSAGE);
  const promo = 13900 - 746 - 9399;
  assert.equal(promo, 3755);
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
