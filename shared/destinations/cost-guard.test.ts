import assert from "node:assert/strict";
import test from "node:test";
import { contributionGuardMessage, parseSupplierPrices, COST_GUARD_CLOSED_MESSAGE } from "./cost-guard";
import { findBarbadosBookingProduct } from "./barbados-products";

test("turtle stays open against the list price and closes if that cost rises", () => {
  const product = findBarbadosBookingProduct("swim-with-turtles-tour");
  assert.ok(product);
  assert.equal(product.pricing.adultAmount, 139);
  assert.equal(product.pricing.infantPricingStatus, "not_sold");
  const guests = { adults: 2, children: 1, infants: 0 };
  assert.equal(contributionGuardMessage(product, guests, null), null);
  assert.equal(
    contributionGuardMessage(product, guests, { adult: 13901, child: 6899 }),
    COST_GUARD_CLOSED_MESSAGE,
  );
  assert.equal(contributionGuardMessage(product, { adults: 1, children: 0, infants: 1 }, null), null);
});

test("beach infants stay priced and highlights infants stay closed", () => {
  const beach = findBarbadosBookingProduct("barbados-beach-day");
  const highlights = findBarbadosBookingProduct("highlights-of-barbados");
  assert.equal(beach?.pricing.infantPricingStatus, "priced");
  assert.equal(highlights?.pricing.infantPricingStatus, "not_sold");
  assert.equal(findBarbadosBookingProduct("harrisons-cave-tour")?.pricing.adultAmount, 142);
  assert.equal(findBarbadosBookingProduct("harrisons-cave-tour")?.pricing.infantPricingStatus, "not_sold");
  assert.equal(findBarbadosBookingProduct("harrisons-cave-tour")?.cancellationPolicy?.days, 7);
  assert.equal(findBarbadosBookingProduct("harrisons-cave-tour")?.costGuard, undefined);
});

test("parser reads the chargeable adult and child prices", () => {
  const html =
    '<span class="tour-price">Price: <span style="text-decoration-line:line-through;">&#36;138.99</span></span> Sale Price: &#36;93.99 ' +
    'Number of Children (Ages 3 to 12) 1 [&#36;68.99]';
  assert.deepEqual(parseSupplierPrices(html), { adultChargeableCents: 9399, childChargeableCents: 6899 });
});
