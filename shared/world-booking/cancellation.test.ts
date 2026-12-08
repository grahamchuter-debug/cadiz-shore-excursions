import assert from "node:assert/strict";
import test from "node:test";
import { findBookingProduct } from "../destinations/catalogue";
import { resolveCancellationReference } from "../destinations/cancellation-reference";
import {
  cancellationBoundaryForReschedule,
  computeCancellationDeadline,
  isBeforeCancellationDeadline,
  localWallTimeToUtc,
} from "./cancellation";

const ACTIVATED = [
  { id: "seville-on-your-own", destination: "cadiz" },
  { id: "soller-valldemossa", destination: "palma" },
  { id: "caminito-del-rey", destination: "malaga" },
  { id: "gran-canaria-and-roque-nublo", destination: "laspalmas" },
  { id: "orkney-charm-highlights-tour", destination: "kirkwall" },
  { id: "rock-of-gibraltar-tour", destination: "gibraltar" },
  { id: "dubrovnik-highlights", destination: "dubrovnik" },
  { id: "giants-causeway-from-belfast-cruise-port", destination: "belfast" },
  { id: "the-antiguan-experience", destination: "antigua" },
] as const;

test("every activated excursion declares an approved cancellation policy", () => {
  for (const item of ACTIVATED) {
    const product = findBookingProduct(item.id);
    assert.ok(product, item.id);
    assert.equal(product?.destinationId, item.destination);
    assert.ok(product?.cancellationPolicy, `${item.id} missing cancellationPolicy`);
  }
});

test("Palma Sóller stores 07:00 Madrid on 4 Feb 2027 for Navigator 6 Feb 2027", () => {
  const product = findBookingProduct("soller-valldemossa");
  assert.ok(product?.cancellationPolicy);
  const deadline = computeCancellationDeadline({
    policy: product!.cancellationPolicy!,
    cruise: {
      date: "2027-02-06",
      shipName: "Seven Seas Navigator",
      shipSlug: "seven-seas-navigator",
    },
    resolveReference: (cruise, reference) => resolveCancellationReference(product!, cruise, reference),
  });
  assert.equal(deadline.deadlineLocal, "2027-02-04T07:00");
  assert.equal(deadline.timeZone, "Europe/Madrid");
  assert.equal(deadline.referenceLocal, "2027-02-06T07:00");
  assert.equal(deadline.unresolvedReason, null);
  assert.match(deadline.displayLabel ?? "", /4 February 2027/);
  // Winter Madrid is UTC+1.
  assert.equal(deadline.deadlineAt, localWallTimeToUtc("2027-02-04T07:00", "Europe/Madrid").toISOString());
});

test("Belfast 48-hour deadline uses the excursion start clock, not ship arrival", () => {
  const product = findBookingProduct("giants-causeway-from-belfast-cruise-port");
  assert.ok(product?.cancellationPolicy);
  const deadline = computeCancellationDeadline({
    policy: product!.cancellationPolicy!,
    cruise: {
      date: "2027-05-07",
      shipName: "Nieuw Statendam",
      shipSlug: "nieuw-statendam",
      arrival: "11:00",
    },
    resolveReference: (cruise, reference) => resolveCancellationReference(product!, cruise, reference),
  });
  assert.equal(deadline.referenceLocal, "2027-05-07T11:30");
  assert.equal(deadline.deadlineLocal, "2027-05-05T11:30");
  assert.equal(deadline.timeZone, "Europe/London");
});

test("14-day destinations become non-refundable at local midnight on day minus 14", () => {
  const cases = [
    { id: "seville-on-your-own", date: "2027-06-20", tz: "Europe/Madrid", deadlineLocal: "2027-06-06T00:00" },
    { id: "rock-of-gibraltar-tour", date: "2027-07-01", tz: "Europe/Gibraltar", deadlineLocal: "2027-06-17T00:00" },
    { id: "dubrovnik-highlights", date: "2027-08-15", tz: "Europe/Zagreb", deadlineLocal: "2027-08-01T00:00" },
    { id: "orkney-charm-highlights-tour", date: "2027-07-10", tz: "Europe/London", deadlineLocal: "2027-06-26T00:00" },
    { id: "the-antiguan-experience", date: "2027-03-15", tz: "America/Antigua", deadlineLocal: "2027-03-01T00:00" },
  ] as const;
  for (const item of cases) {
    const product = findBookingProduct(item.id);
    assert.ok(product?.cancellationPolicy, item.id);
    const deadline = computeCancellationDeadline({
      policy: product!.cancellationPolicy!,
      cruise: { date: item.date, shipName: "Test Ship", shipSlug: "test-ship" },
    });
    assert.equal(deadline.deadlineLocal, item.deadlineLocal, item.id);
    assert.equal(deadline.timeZone, item.tz, item.id);
    assert.equal(isBeforeCancellationDeadline(deadline.deadlineAt, localWallTimeToUtc(item.deadlineLocal, item.tz)), false);
    assert.equal(
      isBeforeCancellationDeadline(
        deadline.deadlineAt,
        new Date(localWallTimeToUtc(item.deadlineLocal, item.tz).getTime() - 1000),
      ),
      true,
    );
  }
});

test("Malaga and Las Palmas have no free-cancellation window", () => {
  for (const id of ["caminito-del-rey", "gran-canaria-and-roque-nublo"]) {
    const product = findBookingProduct(id);
    assert.ok(product?.cancellationPolicy);
    const deadline = computeCancellationDeadline({
      policy: product!.cancellationPolicy!,
      cruise: { date: "2027-06-01", shipName: "Test Ship", shipSlug: "test-ship" },
    });
    assert.equal(deadline.deadlineAt, null);
    assert.equal(deadline.unresolvedReason, "no_free_cancellation");
  }
});

test("rescheduling recalculates the deadline and reports the previous window", () => {
  const product = findBookingProduct("soller-valldemossa");
  assert.ok(product?.cancellationPolicy);
  const previous = computeCancellationDeadline({
    policy: product!.cancellationPolicy!,
    cruise: { date: "2027-02-06", shipName: "Seven Seas Navigator", shipSlug: "seven-seas-navigator" },
    resolveReference: (cruise, reference) => resolveCancellationReference(product!, cruise, reference),
  });
  const boundary = cancellationBoundaryForReschedule({
    policy: product!.cancellationPolicy!,
    previous,
    nextCruise: { date: "2027-04-17", shipName: "Norwegian Prima", shipSlug: "norwegian-prima" },
    resolveReference: (cruise, reference) => resolveCancellationReference(product!, cruise, reference),
    now: new Date("2026-12-08T12:00:00Z"),
  });
  assert.equal(boundary.stillInsidePreviousWindow, true);
  assert.equal(boundary.next.deadlineLocal, "2027-04-15T07:00");
  assert.notEqual(boundary.next.deadlineLocal, previous.deadlineLocal);
});

test("DST: Madrid summer offset is applied for a July 48-hour deadline", () => {
  const product = findBookingProduct("soller-valldemossa");
  assert.ok(product?.cancellationPolicy);
  const deadline = computeCancellationDeadline({
    policy: product!.cancellationPolicy!,
    cruise: {
      date: "2027-07-16",
      shipName: "Test Ship",
      shipSlug: "test-ship",
      arrival: "09:00",
    },
  });
  assert.equal(deadline.deadlineLocal, "2027-07-14T09:00");
  // CEST is UTC+2.
  assert.equal(deadline.deadlineAt, "2027-07-14T07:00:00.000Z");
});
