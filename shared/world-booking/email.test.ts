import assert from "node:assert/strict";
import { test } from "node:test";
import { antiguaBookingCore } from "../destinations/antigua";
import { findAntiguaBookingProduct } from "../destinations/antigua-products";
import { cadizBookingCore } from "../destinations/cadiz";
import { findCadizBookingProduct } from "../destinations/cadiz-products";
import { computeCancellationDeadline } from "./cancellation";
import {
  calculateBookingQuote,
  confirmedCustomerEmail,
  declinedCustomerEmail,
  destinationBrandFromCore,
  PricingError,
  renderCustomerBookingEmailHtml,
  renderCustomerBookingEmailText,
  renderOpsRequestEmailHtml,
  requestedCustomerEmail,
  supplierRequestEmail,
  usesFlatGuestPricing,
} from "./index";

const brand = destinationBrandFromCore(cadizBookingCore);
const past = findCadizBookingProduct("seville-on-your-own");
assert.ok(past);

test("customer email shell renders premium HTML without markdown artefacts", () => {
  const mail = requestedCustomerEmail({
    reference: "W2CDZ-MAILTEST",
    product: past,
    cruise: {
      date: "2026-06-15",
      shipName: "Celebrity Ascent",
      shipSlug: "celebrity-ascent",
      cruiseLine: "Celebrity Cruises",
      isCustomShip: false,
      scheduleMatched: true,
    },
    guests: { adults: 1, children: 0, infants: 0 },
    amountLabel: "€75",
    customerName: "Alex Traveller",
    brand,
  });
  assert.match(mail.bodyLines.join("\n"), /Duration: Approximately 8 hours/);
  const html = renderCustomerBookingEmailHtml(mail.shell);
  assert.match(html, /We've received your excursion booking/);
  assert.match(html, /Payment received · Booking received/);
  assert.match(html, /more than 14 days before the excursion/);
  assert.match(html, /Alex/);
  assert.match(html, /Monday, 15 June 2026/);
  assert.match(html, /hello@cadizshoreexcursions.com/);
  assert.doesNotMatch(html, /###/);
  assert.doesNotMatch(html, /\*\*/);
});

test("ops email removes markdown headings and includes review link when provided", () => {
  const email = supplierRequestEmail({
    reference: "W2CDZ-OPSLINK",
    product: past,
    cruise: {
      date: "2026-06-15",
      shipName: "Celebrity Ascent",
      shipSlug: "celebrity-ascent",
      cruiseLine: "Celebrity Cruises",
      isCustomShip: false,
      scheduleMatched: true,
    },
    guests: { adults: 2, children: 0, infants: 0 },
    customer: { name: "Alex Traveller", email: "alex@example.com", phone: "+447700900123" },
    amountLabel: "€150",
    reviewUrl: "https://bookings.test/operator/review?ref=W2CDZ-OPSLINK&t=abc123",
  });
  const html = renderOpsRequestEmailHtml(email.shell);
  assert.match(email.subject, /ACTION REQUIRED — Cadiz booking request — W2CDZ-OPSLINK/);
  assert.match(html, /Review booking/);
  assert.match(html, /Paid · Supplier confirmation required/);
  assert.match(html, /Alex Traveller/);
  assert.doesNotMatch(email.body, /###/);
  assert.doesNotMatch(html, /###/);
});

test("confirmed and declined emails use status badges and refund wording", () => {
  const confirmed = confirmedCustomerEmail({
    reference: "W2CDZ-CONF",
    product: past,
    cruise: {
      date: "2026-06-15",
      shipName: "Celebrity Ascent",
      shipSlug: "celebrity-ascent",
      cruiseLine: "Celebrity Cruises",
      isCustomShip: false,
      scheduleMatched: true,
    },
    guests: { adults: 2, children: 0, infants: 0 },
    amountLabel: "€150",
    customerName: "Alex Traveller",
    brand,
  });
  const declined = declinedCustomerEmail({
    reference: "W2CDZ-DECL",
    product: past,
    cruise: {
      date: "2026-06-15",
      shipName: "Celebrity Ascent",
      shipSlug: "celebrity-ascent",
      cruiseLine: "Celebrity Cruises",
      isCustomShip: false,
      scheduleMatched: true,
    },
    guests: { adults: 2, children: 0, infants: 0 },
    amountLabel: "€150",
    customerName: "Alex Traveller",
    refundState: "refunded",
    brand,
  });
  assert.match(renderCustomerBookingEmailHtml(confirmed.shell), /Your Seville shore excursion is confirmed/);
  assert.match(renderCustomerBookingEmailHtml(declined.shell), /couldn't confirm your excursion/);
  assert.match(renderCustomerBookingEmailHtml(declined.shell), /Refunded/);
  assert.match(renderCustomerBookingEmailHtml(declined.shell), /refunded .* in full to your original payment method/i);
});

test("verified Magnifica departure is on the customer and supplier emails", () => {
  const cruise = {
    date: "2026-12-30",
    shipName: "MSC Magnifica",
    shipSlug: "msc-magnifica",
    cruiseLine: "MSC Cruises",
    isCustomShip: false,
    scheduleMatched: true,
  };
  const guests = { adults: 2, children: 0, infants: 0 };
  const received = requestedCustomerEmail({
    reference: "W2CDZ-MAG1030",
    product: past,
    cruise,
    guests,
    amountLabel: "€196",
    customerName: "Alex Traveller",
    brand,
  });
  const confirmed = confirmedCustomerEmail({
    reference: "W2CDZ-MAG1030",
    product: past,
    cruise,
    guests,
    amountLabel: "€196",
    customerName: "Alex Traveller",
    brand,
  });
  const ops = supplierRequestEmail({
    reference: "W2CDZ-MAG1030",
    product: past,
    cruise,
    guests,
    amountLabel: "€196",
  });
  const receivedHtml = renderCustomerBookingEmailHtml(received.shell);
  const confirmedHtml = renderCustomerBookingEmailHtml(confirmed.shell);
  const opsHtml = renderOpsRequestEmailHtml(ops.shell);
  for (const html of [receivedHtml, confirmedHtml, opsHtml]) {
    assert.match(html, /Departure/);
    assert.match(html, /10:30 local time/);
  }
  assert.match(opsHtml, /Book SEG EUCZSEVSHUTTLE for MSC Magnifica on Wednesday, 30 December 2026, departing 10:30 local time/);
  assert.match(opsHtml, /manually verified by Graham/);
  assert.doesNotMatch(receivedHtml, /manually verified by Graham/);
  assert.doesNotMatch(confirmedHtml, /manually verified by Graham/);
});

test("flat per-guest pricing still applies", () => {
  assert.equal(usesFlatGuestPricing(past), true);
  assert.equal(calculateBookingQuote(past, { adults: 4, children: 0, infants: 0 }).amountMajor, 392);
  assert.throws(
    () => calculateBookingQuote(past, { adults: 9, children: 0, infants: 0 }),
    (error: unknown) => error instanceof PricingError && error.code === "GUEST_LIMIT",
  );
});

test("Cadiz customer emails never mention Corfu in the footer", () => {
  const cruise = {
    date: "2026-06-15",
    shipName: "Celebrity Ascent",
    shipSlug: "celebrity-ascent",
    cruiseLine: "Celebrity Cruises",
    isCustomShip: false,
    scheduleMatched: true,
  };
  const base = {
    reference: "W2CDZ-FOOTER01",
    product: past,
    cruise,
    guests: { adults: 2, children: 0, infants: 0 },
    amountLabel: "€176",
    customerName: "Alex Traveller",
    brand,
  };
  const mails = [
    requestedCustomerEmail(base),
    confirmedCustomerEmail(base),
    declinedCustomerEmail({ ...base, refundState: "refunded" }),
  ];
  for (const mail of mails) {
    const html = renderCustomerBookingEmailHtml(mail.shell);
    const text = renderCustomerBookingEmailText(mail.shell);
    assert.doesNotMatch(html, /Corfu/);
    assert.doesNotMatch(text, /Corfu/);
    assert.match(html, /Cadiz Shore Excursions<br>Cruise-first shore excursions/);
  }
});

test("Antigua confirmation emails include the exact stored cancellation deadline", () => {
  const product = findAntiguaBookingProduct("the-antiguan-experience");
  assert.ok(product?.cancellationPolicy);
  assert.equal(product.cancellationPolicy?.timeZone, "America/Antigua");
  assert.equal(product.pricing.currency, "USD");
  assert.equal(product.pricing.pricePerGuest, 109);
  assert.equal(calculateBookingQuote(product, { adults: 1, children: 0, infants: 0 }).amountCents, 10900);
  assert.equal(calculateBookingQuote(product, { adults: 2, children: 0, infants: 0 }).amountCents, 21800);
  const brandAntigua = destinationBrandFromCore(antiguaBookingCore);
  const cruise = {
    date: "2027-03-15",
    shipName: "Test Ship",
    shipSlug: "test-ship",
    cruiseLine: "Test Line",
    isCustomShip: false,
    scheduleMatched: true,
  };
  const deadline = computeCancellationDeadline({ policy: product.cancellationPolicy, cruise });
  assert.equal(deadline.deadlineLocal, "2027-03-01T00:00");
  const facts = {
    label: deadline.displayLabel,
    local: deadline.deadlineLocal,
    timeZone: deadline.timeZone,
    paragraph: deadline.customerParagraph,
  };
  const receipt = requestedCustomerEmail({
    reference: "W2ANU-TEST01",
    product,
    cruise,
    guests: { adults: 2, children: 0, infants: 0 },
    amountLabel: "$217.78",
    customerName: "Alex Traveller",
    brand: brandAntigua,
    cancellationDeadline: facts,
  });
  const confirmed = confirmedCustomerEmail({
    reference: "W2ANU-TEST01",
    product,
    cruise,
    guests: { adults: 2, children: 0, infants: 0 },
    amountLabel: "$217.78",
    customerName: "Alex Traveller",
    brand: brandAntigua,
    cancellationDeadline: facts,
  });
  const ops = supplierRequestEmail({
    reference: "W2ANU-TEST01",
    product,
    cruise,
    guests: { adults: 2, children: 0, infants: 0 },
    amountLabel: "$217.78",
    cancellationDeadline: facts,
  });
  for (const mail of [receipt, confirmed]) {
    const text = renderCustomerBookingEmailText(mail.shell);
    assert.match(text, /Free cancellation until/);
    assert.match(text, /1 March 2027 at 00:00 GMT-4/);
    assert.match(text, /Cheers Restaurant, Heritage Quay/);
    assert.doesNotMatch(text, /Heavenly Tours|phoenixj|783 8649/);
  }
  assert.match(ops.subject, /Antigua/);
  assert.match(ops.body, /Customer cancellation deadline/);
  assert.match(ops.body, /1 March 2027 at 00:00 GMT-4/);
  assert.match(ops.body, /Heavenly Tours/);
  assert.match(ops.body, /phoenixj@heavenly-tours.com/);
});
