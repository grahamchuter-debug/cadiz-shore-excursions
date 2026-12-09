import assert from "node:assert/strict";
import test from "node:test";
import { bookingCoreFor, checkoutClosedReason, findBookingProduct } from "../destinations/catalogue";
import {
  CONFIDENTIAL_CATALOGUE_FIELDS,
  PUBLIC_CATALOGUE_FIELDS,
  looksConfidentialCustomerCopy,
} from "./public-catalogue-allowlist";
import { destinationBrandFromCore, requestedCustomerEmail, supplierRequestEmail } from "./communications";

const LIVE_SLUGS = [
  "caminito-del-rey",
  "soller-valldemossa",
  "gran-canaria-and-roque-nublo",
  "orkney-charm-highlights-tour",
  "rock-of-gibraltar-tour",
  "dubrovnik-highlights",
  "giants-causeway-from-belfast-cruise-port",
  "the-antiguan-experience",
  "seville-on-your-own",
  "small-group-seville",
] as const;

test("public and confidential allowlists do not overlap", () => {
  const publicSet = new Set<string>(PUBLIC_CATALOGUE_FIELDS);
  for (const field of CONFIDENTIAL_CATALOGUE_FIELDS) {
    assert.equal(publicSet.has(field), false, field);
  }
});

test("closed-checkout messages never expose supplier cost or contribution", () => {
  for (const slug of LIVE_SLUGS) {
    const product = findBookingProduct(slug);
    assert.ok(product, slug);
    const closed = checkoutClosedReason({ ...product, availability: "comingSoon" });
    if (!closed) continue;
    assert.equal(looksConfidentialCustomerCopy(closed), false, `${slug}: ${closed}`);
  }
  const caminito = findBookingProduct("caminito-del-rey");
  assert.ok(caminito);
  const message = checkoutClosedReason({ ...caminito, availability: "comingSoon" });
  assert.ok(message);
  assert.match(message, /€95/);
  assert.doesNotMatch(message, /€67|supplier cost/i);
});

test("customer reservation emails keep confidential fulfilment text off the customer copy", () => {
  for (const slug of LIVE_SLUGS) {
    const product = findBookingProduct(slug);
    assert.ok(product, slug);
    if (product.availability !== "live") continue;
    const core = bookingCoreFor(product);
    const cruise = {
      date: "2027-06-15",
      shipName: "Test Ship",
      shipSlug: "test-ship",
      cruiseLine: "Test",
      isCustomShip: false,
      scheduleMatched: true,
    };
    const guests = { adults: 2, children: 0, infants: 0 };
    const customer = requestedCustomerEmail({
      brand: destinationBrandFromCore(core),
      product,
      reference: "TEST-REF",
      cruise,
      guests,
      amountLabel: "100.00",
      customerName: "Test Guest",
    });
    const customerText = [customer.subject, customer.customerHeading, ...customer.bodyLines].join("\n");
    assert.equal(looksConfidentialCustomerCopy(customerText), false, slug);

    if (product.fulfilmentInstruction) {
      const ops = supplierRequestEmail({
        product,
        reference: "TEST-REF",
        cruise,
        guests,
        customer: { name: "Test Guest", email: "test@example.com", phone: "+10000000000" },
        amountLabel: "100.00",
      });
      assert.match(ops.body, /./);
      assert.notEqual(ops.body, customerText);
    }
  }
});
