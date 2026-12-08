import assert from "node:assert/strict";
import { test } from "node:test";
import { findCadizBookingProduct } from "./cadiz-products";
import {
  callFitsSevilleShuttle,
  excursionDepartureLabel,
  findPublishedCall,
  findVerifiedSupplierDeparture,
  verifiedDepartureError,
} from "./cadiz-departures";

const product = findCadizBookingProduct("seville-on-your-own")!;

test("30 December 2026 MSC Magnifica overnight call is bookable", () => {
  const call = findPublishedCall("2026-12-30", "MSC Magnifica", "msc-magnifica");
  assert.ok(call);
  assert.equal(callFitsSevilleShuttle(call), true);
  assert.equal(
    verifiedDepartureError(product, {
      date: "2026-12-30",
      shipName: "MSC Magnifica",
      shipSlug: "msc-magnifica",
      isCustomShip: false,
    }),
    null,
  );
});

test("MSC Magnifica on 30 December 2026 has the verified 10:30 departure", () => {
  const found = findVerifiedSupplierDeparture("2026-12-30", "MSC Magnifica", "msc-magnifica");
  assert.ok(found);
  assert.equal(found.departureTime, "10:30");
  assert.equal(found.supplier, "SEG");
  assert.equal(found.supplierProductCode, "EUCZSEVSHUTTLE");
  assert.equal(found.availability, "manually_verified");
  assert.equal(found.verifiedBy, "Graham");
  assert.equal(excursionDepartureLabel("2026-12-30", "msc-magnifica", "msc-magnifica"), "10:30 local time");
  assert.equal(excursionDepartureLabel("2026-12-30", "Iona", "iona"), null);
});

test("30 December 2026 Iona is not bookable without published times", () => {
  const call = findPublishedCall("2026-12-30", "Iona", "iona");
  assert.ok(call);
  assert.equal(call.arrival ?? "", "");
  assert.equal(call.departure ?? "", "");
  assert.equal(callFitsSevilleShuttle(call), false);
  assert.match(
    verifiedDepartureError(product, {
      date: "2026-12-30",
      shipName: "Iona",
      shipSlug: "iona",
      isCustomShip: false,
    }) ?? "",
    /not open to book online/,
  );
});

test("an unlisted ship cannot start a direct Seville booking", () => {
  assert.match(
    verifiedDepartureError(product, {
      date: "2026-12-30",
      shipName: "Some Other Ship",
      shipSlug: "not-listed",
      isCustomShip: true,
    }) ?? "",
    /not open to book online/,
  );
});

test("small-group Seville is not gated by the shuttle departure rule", () => {
  const overall = findCadizBookingProduct("small-group-seville")!;
  assert.equal(
    verifiedDepartureError(overall, {
      date: "2099-06-15",
      shipName: "Celebrity Ascent",
      shipSlug: "celebrity-ascent",
      isCustomShip: false,
    }),
    null,
  );
});
