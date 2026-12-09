import assert from "node:assert/strict";
import test from "node:test";
import { contributionAfterFees, expectedSupplierCostCents, supplierCostSnapshot } from "./stripe-reconcile";

test("contribution is net minus supplier cost", () => {
  assert.equal(contributionAfterFees({ netCents: 8626, supplierCostCents: 6250 }), 2376);
  assert.equal(contributionAfterFees({ netCents: 8626, supplierCostCents: null }), null);
});

test("expected supplier cost uses paying guests", () => {
  assert.equal(
    expectedSupplierCostCents({ adults: 2, children: 1, guest_count: 3, product_id: "x" }, 4700),
    14100,
  );
  assert.equal(
    expectedSupplierCostCents({ adults: 0, children: 0, guest_count: 2, product_id: "x" }, 4500),
    9000,
  );
  assert.equal(expectedSupplierCostCents({ adults: 1, children: 0, guest_count: 1, product_id: "x" }, null), null);
});

test("a later live cost does not replace a reservation snapshot", () => {
  assert.equal(supplierCostSnapshot(9399, 13899), 9399);
  assert.equal(supplierCostSnapshot(null, 9399), 9399);
});
