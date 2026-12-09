import { bookingCoreFor, checkoutClosedReason, checkoutReturnOrigin, findBookingProduct } from "../../../../shared/destinations/catalogue";
import { liveSupplierCost, logCostGuardReview, reviewCostGuard } from "../../../../shared/destinations/cost-guard";
import { departureError } from "../../../../shared/destinations/departure-check";
import {
  assertClientTotalMatches,
  calculateBookingQuote,
  checkoutIdempotencyMaterial,
  createBookingReference,
  createIdempotencyKey,
  partySize,
  productRequiresPassengers,
  sellingPricePerGuest,
  usesFlatGuestPricing,
  bookingPayloadForStorage,
  validateCruise,
  validateCustomer,
  validatePassengers,
} from "../../../../shared/world-booking";
import { invalidCheckoutInputBody, readCheckoutInput } from "../checkout-input";
import { jsonResponse } from "../cors";
import {
  getBookingByIdempotencyKey,
  insertBooking,
  markCheckoutCreateFailed,
  updateBookingStripeIds,
} from "../db";
import { bookingsAreEnabled, liveCheckoutBlock } from "../live-gate";
import { encryptPassengers, PassengerCryptoError } from "../passenger-crypto";
import { deadlineColumns, deadlineFromProduct, emptyStripeFinanceColumns } from "../booking-deadline";
import { expectedSupplierCostCents } from "../stripe-reconcile";
import { createStripe } from "../stripe";
import { assertStripeTestSecret, StripeModeError } from "../stripe-guard";

function stripeLineItems(
  product: NonNullable<ReturnType<typeof findBookingProduct>>,
  guests: { adults: number; children: number; infants: number },
  currency: string,
  description: string,
  flatUnitCents: number,
) {
  const item = (name: string, quantity: number, unitCents: number) => ({
    quantity,
    price_data: {
      currency,
      unit_amount: unitCents,
      product_data: { name: name.slice(0, 120), description: description.slice(0, 500) },
    },
  });
  if (usesFlatGuestPricing(product)) return [item(product.name, partySize(guests), flatUnitCents)];
  const lines = [];
  if (guests.adults > 0) lines.push(item(`${product.name} — adult`, guests.adults, Math.round(product.pricing.adultAmount * 100)));
  if (guests.children > 0 && product.pricing.childAmount != null && product.pricing.childPricingStatus === "priced") {
    lines.push(item(`${product.name} — child`, guests.children, Math.round(product.pricing.childAmount * 100)));
  }
  if (
    guests.infants > 0 &&
    product.pricing.infantAmount != null &&
    product.pricing.infantAmount > 0 &&
    product.pricing.infantPricingStatus === "priced"
  ) {
    lines.push(item(`${product.name} — infant`, guests.infants, Math.round(product.pricing.infantAmount * 100)));
  }
  return lines;
}

function siteBaseUrl(env: Env): string {
  const raw = (env.SITE_BASE_URL || "http://localhost:3000").trim().replace(/\/$/, "");
  if (!raw) throw new Error("SITE_BASE_URL is not configured");
  return raw;
}

export async function handleCreateCheckout(request: Request, env: Env): Promise<Response> {
  if (!bookingsAreEnabled(env)) {
    return jsonResponse(
      {
        ok: false,
        code: "BOOKINGS_DISABLED",
        message: "Cadiz online booking is switched off. No payment was taken.",
      },
      503,
    );
  }

  const paymentsMode = String(env.PAYMENTS_MODE);
  if (paymentsMode !== "test" && paymentsMode !== "live") {
    return jsonResponse(
      {
        ok: false,
        code: "TEST_PAYMENTS_REQUIRED",
        message: "Stripe Checkout is only available when PAYMENTS_MODE is test or live.",
      },
      503,
    );
  }

  if (paymentsMode === "test") {
    try {
      assertStripeTestSecret(env.STRIPE_SECRET_KEY);
    } catch (err) {
      if (err instanceof StripeModeError) {
        return jsonResponse({ ok: false, code: err.code, message: err.message }, 503);
      }
      throw err;
    }
  }

  const input = await readCheckoutInput(request);
  if (!input.ok) {
    const invalid = invalidCheckoutInputBody(input);
    return jsonResponse(invalid.body, invalid.status);
  }
  const body = input.body;

  if ("successUrl" in body || "cancelUrl" in body || "unitPrice" in body || "currency" in body || "amountCents" in body) {
    console.warn(JSON.stringify({ ignored_client_price_or_redirect: true }));
  }

  const product = findBookingProduct(body.productId);
  if (!product || product.bookingMode !== "request") {
    return jsonResponse({ ok: false, code: "UNKNOWN_PRODUCT", message: "This excursion cannot be requested here." }, 400);
  }
  const closed = checkoutClosedReason(product);
  if (closed) return jsonResponse({ ok: false, code: "CHECKOUT_CLOSED", message: closed }, 503);

  if (paymentsMode === "live") {
    const block = liveCheckoutBlock(env, product);
    if (block) return jsonResponse({ ok: false, code: block.code, message: block.message }, 503);
  }

  const customerError = validateCustomer(body.customer);
  if (customerError) return jsonResponse({ ok: false, code: "CUSTOMER", message: customerError }, 400);
  const cruiseError = validateCruise(body.cruise);
  if (cruiseError) return jsonResponse({ ok: false, code: "CRUISE", message: cruiseError }, 400);
  const sailingError = departureError(product, body.cruise);
  if (sailingError) return jsonResponse({ ok: false, code: "DEPARTURE", message: sailingError }, 400);
  const passengerError = validatePassengers(product, body.guests, body.passengers);
  if (passengerError) return jsonResponse({ ok: false, code: "PASSENGERS", message: passengerError }, 400);
  if (product.minimumAge && body.minimumAgeConfirmed !== true) {
    return jsonResponse(
      {
        ok: false,
        code: "AGE",
        message: `Every guest must be ${product.minimumAge} or over. No payment was taken.`,
      },
      400,
    );
  }
  if (!body.confirmationAcknowledged) {
    return jsonResponse(
      {
        ok: false,
        code: "CONSENT",
        message:
          product.customerCheckout === "direct"
            ? "Please confirm the booking terms before payment."
            : "Please acknowledge that this is a request, not a confirmation.",
      },
      400,
    );
  }

  let quote;
  try {
    quote = calculateBookingQuote(product, body.guests);
    assertClientTotalMatches(quote, body.clientDisplayedTotalCents);
    if (quote.pricingNeedsConfirmation) {
      return jsonResponse({ ok: false, code: "PRICE", message: "This party cannot be priced yet. No payment was taken." }, 400);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Price could not be calculated.";
    return jsonResponse({ ok: false, code: "PRICE", message }, 400);
  }

  const liveCost = await liveSupplierCost(product);
  const costReview = reviewCostGuard(product, body.guests, liveCost);
  logCostGuardReview(product.id, costReview);
  const closedForCost = costReview.message;
  if (closedForCost) {
    return jsonResponse({ ok: false, code: "CLOSED", message: closedForCost }, 409);
  }

  const guestCount = partySize(body.guests);
  const unitAmountCents = Math.round(sellingPricePerGuest(product) * 100);
  const idempotencyKey = createIdempotencyKey(
    checkoutIdempotencyMaterial({
      productId: product.id,
      date: body.cruise.date,
      shipSlug: body.cruise.shipSlug,
      adults: body.guests.adults,
      children: body.guests.children,
      infants: body.guests.infants,
      email: body.customer.email,
      bookingSessionId: body.bookingSessionId,
    }),
  );

  const existing = await getBookingByIdempotencyKey(env, idempotencyKey);
  if (existing?.stripe_checkout_session_id) {
    try {
      const stripe = createStripe(env);
      const session = await stripe.checkout.sessions.retrieve(existing.stripe_checkout_session_id);
      if (session.url && session.status !== "expired") {
        return jsonResponse({
          ok: true,
          url: session.url,
          checkoutUrl: session.url,
          reference: existing.booking_reference,
          sessionId: session.id,
          status: existing.status,
          preview: paymentsMode !== "live",
        });
      }
    } catch (err) {
      console.warn("reuse_session_failed", String(err));
    }
    await markCheckoutCreateFailed(env, existing.booking_reference);
  } else if (existing && !existing.stripe_checkout_session_id) {
    await markCheckoutCreateFailed(env, existing.booking_reference);
  }

  const reference = createBookingReference(bookingCoreFor(product));
  const now = new Date().toISOString();
  const origin = checkoutReturnOrigin(product, siteBaseUrl(env));
  const successUrl = `${origin}${product.receivedPath}?session_id={CHECKOUT_SESSION_ID}&ref=${encodeURIComponent(reference)}`;
  const cancelUrl = `${origin}${product.bookingPath}?step=pay`;

  let passengersEncrypted: string | null = null;
  let passengersCount = 0;
  if (body.passengers?.length && productRequiresPassengers(product)) {
    try {
      const encrypted = await encryptPassengers(body.passengers, env.PASSENGER_DATA_ENCRYPTION_KEY);
      if (encrypted) {
        passengersEncrypted = encrypted.ciphertext;
        passengersCount = encrypted.passengerCount;
      }
    } catch (err) {
      if (err instanceof PassengerCryptoError && err.code === "MISSING_PASSENGER_KEY") {
        return jsonResponse(
          {
            ok: false,
            code: "MISSING_PASSENGER_KEY",
            message: "Passenger encryption is not configured. No payment was taken.",
          },
          503,
        );
      }
      if (err instanceof PassengerCryptoError) {
        return jsonResponse({ ok: false, code: err.code, message: err.message }, 503);
      }
      throw err;
    }
  }

  // Persist non-sensitive booking JSON only — never store passport plaintext in payload_json.
  const storagePayload = bookingPayloadForStorage(body);
  delete storagePayload.passengers;

  const deadline = deadlineFromProduct(product, {
    date: body.cruise.date,
    shipName: body.cruise.shipName,
    shipSlug: body.cruise.shipSlug,
    arrival: body.cruise.arrival,
    departure: body.cruise.departure,
  });
  const notes = body.customer.operationalNotes?.trim() || null;
  const internalTest = notes && /\bINTERNAL TEST\b/i.test(notes) ? 1 : 0;
  const supplierCost = expectedSupplierCostCents(
    {
      adults: body.guests.adults,
      children: body.guests.children,
      guest_count: guestCount,
      product_id: product.id,
    },
    product.expectedSupplierCostPerPayingGuestCents,
  );

  try {
    await insertBooking(env, {
      id: crypto.randomUUID(),
      booking_reference: reference,
      booking_session_id: body.bookingSessionId,
      destination_id: product.destinationId,
      product_id: product.id,
      product_name: product.name,
      cruise_date: body.cruise.date,
      ship_name: body.cruise.shipName,
      ship_slug: body.cruise.shipSlug,
      guest_count: guestCount,
      adults: body.guests.adults,
      children: body.guests.children,
      infants: body.guests.infants,
      unit_amount_cents: unitAmountCents,
      amount_total_cents: quote.amountCents,
      currency: quote.currency,
      customer_name: body.customer.name.trim(),
      customer_email: body.customer.email.trim().toLowerCase(),
      customer_phone: body.customer.phone.trim(),
      operational_notes: notes,
      status: "payment_pending",
      payment_status: "unpaid",
      stripe_checkout_session_id: null,
      stripe_payment_intent_id: null,
      stripe_refund_id: null,
      idempotency_key: idempotencyKey,
      payload_json: JSON.stringify(storagePayload),
      passengers_encrypted: passengersEncrypted,
      passengers_count: passengersCount,
      passengers_redacted_at: null,
      ...deadlineColumns(deadline),
      ...emptyStripeFinanceColumns(),
      supplier_cost_cents: supplierCost,
      contribution_cents: null,
      internal_test: internalTest,
      created_at: now,
      updated_at: now,
    });
  } catch (err) {
    const raced = await getBookingByIdempotencyKey(env, idempotencyKey);
    if (raced?.stripe_checkout_session_id) {
      try {
        const stripe = createStripe(env);
        const session = await stripe.checkout.sessions.retrieve(raced.stripe_checkout_session_id);
        if (session.url) {
          return jsonResponse({
            ok: true,
            url: session.url,
            checkoutUrl: session.url,
            reference: raced.booking_reference,
            sessionId: session.id,
            status: raced.status,
            preview: paymentsMode !== "live",
          });
        }
      } catch (retrieveErr) {
        console.warn("race_retrieve_failed", String(retrieveErr));
      }
    }
    console.error("insert_booking_failed", String(err));
    return jsonResponse({ ok: false, code: "PERSIST", message: "Could not create booking." }, 500);
  }

  const metadata: Record<string, string> = {
    booking_ref: reference,
    booking_session_id: body.bookingSessionId.slice(0, 40),
    product_id: product.id.slice(0, 40),
    destination: product.destinationId.slice(0, 40),
    cruise_date: body.cruise.date,
    ship: body.cruise.shipName.slice(0, 80),
    guest_count: String(guestCount),
    payments_mode: paymentsMode,
  };

  const lineDescription = [
    product.name,
    body.cruise.date,
    body.cruise.shipName,
    `${guestCount} guest${guestCount === 1 ? "" : "s"}`,
  ].join(" · ");

  const lineItems = stripeLineItems(product, body.guests, quote.currency.toLowerCase(), lineDescription, unitAmountCents);
  const chargedCents = lineItems.reduce((sum, line) => sum + line.quantity * line.price_data.unit_amount, 0);
  if (chargedCents !== quote.amountCents) {
    return jsonResponse({ ok: false, code: "PRICE", message: "The checkout total does not match the quoted price. No payment was taken." }, 400);
  }

  try {
    const stripe = createStripe(env);
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        payment_method_types: ["card"],
        client_reference_id: reference,
        customer_email: body.customer.email.trim().toLowerCase(),
        customer_creation: "if_required",
        line_items: lineItems,
        metadata,
        payment_intent_data: {
          metadata,
          description: lineDescription.slice(0, 1000),
        },
        success_url: successUrl,
        cancel_url: cancelUrl,
      },
      { idempotencyKey },
    );

    if (!session.url) {
      await markCheckoutCreateFailed(env, reference);
      return jsonResponse({ ok: false, code: "STRIPE", message: "Stripe did not return a Checkout URL." }, 502);
    }

    const paymentIntentId =
      typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;
    await updateBookingStripeIds(env, reference, session.id, paymentIntentId);

    return jsonResponse({
      ok: true,
      url: session.url,
      checkoutUrl: session.url,
      reference,
      sessionId: session.id,
      status: "payment_pending",
      preview: paymentsMode !== "live",
      cancellationDeadline: deadline
        ? {
            at: deadline.deadlineAt,
            local: deadline.deadlineLocal,
            timeZone: deadline.timeZone,
            label: deadline.displayLabel,
            paragraph: deadline.customerParagraph,
          }
        : null,
    });
  } catch (err) {
    if (err instanceof StripeModeError) {
      return jsonResponse({ ok: false, code: err.code, message: err.message }, 503);
    }
    console.error("stripe_session_create_failed", String(err));
    try {
      await markCheckoutCreateFailed(env, reference);
    } catch (markErr) {
      console.error("mark_checkout_failed_error", String(markErr));
    }
    return jsonResponse({ ok: false, code: "STRIPE", message: "Could not start secure payment." }, 502);
  }
}
