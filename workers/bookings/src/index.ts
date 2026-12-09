/**
 * Cadiz request-to-book Worker.
 *
 * Stripe TEST (PAYMENTS_MODE=test) and LIVE (PAYMENTS_MODE=live) are supported.
 * Live requires LIVE_PAYMENTS_CODE_ENABLED + LIVE_PAYMENTS_UNLOCK + sk_live_ secret.
 * TEST and LIVE keys are never interchangeable. Corfu / Portofino / Villefranche are unchanged.
 */
import { BARBADOS_BOOKING_PRODUCTS } from "../../../shared/destinations/barbados-products";
import { BARCELONA_BOOKING_PRODUCTS } from "../../../shared/destinations/barcelona-products";
import { bookingCoreFor, findBookingProduct } from "../../../shared/destinations/catalogue";
import { liveSupplierCost } from "../../../shared/destinations/cost-guard";
import { departureError } from "../../../shared/destinations/departure-check";
import {
  assertClientTotalMatches,
  calculateBookingQuote,
  checkoutIdempotencyMaterial,
  createBookingReference,
  createIdempotencyKey,
  destinationBrandFromCore,
  requestedCustomerEmail,
  statusAfterPaymentSuccess,
  supplierRequestEmail,
  validateCruise,
  validateCustomer,
} from "../../../shared/world-booking";
import type { CreateBookingRequestInput } from "../../../shared/world-booking/types";
import { invalidCheckoutInputBody, readCheckoutInput } from "./checkout-input";
import { corsHeaders, jsonResponse, withCors } from "./cors";
import { formatMajorMoneyForEmail } from "./logic";
import { syncBookingsToOps } from "./ops-sync";
import { reconcilePendingStripeFinance } from "./stripe-reconcile";
import { handleAdminRequest, isAdminPath } from "./routes/admin";
import { handleCreateCheckout } from "./routes/checkout";
import { handleOperatorConfirm, handleOperatorDecline } from "./routes/operator";
import { handleOperatorReviewAction, handleOperatorReviewPage } from "./routes/operator-review";
import { handleGetCheckoutSession } from "./routes/session";
import { handleStripeWebhook } from "./routes/webhook";
import { isLiveStripeSecret } from "./stripe-guard";

type PreviewRecord = {
  reference: string;
  status: string;
  productId: string;
  amountCents: number;
  currency: string;
  bookingSessionId: string;
  idempotencyKey: string;
  payload: CreateBookingRequestInput;
  createdAt: string;
};

const previewMemory = new Map<string, PreviewRecord>();
const previewBySession = new Map<string, string>();

function paymentsModeValue(env: { PAYMENTS_MODE?: string }): string {
  return String(env.PAYMENTS_MODE ?? "preview");
}

const worker = {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    // Admin is same-origin HTML only: no CORS headers, ever.
    if (isAdminPath(url.pathname)) {
      return handleAdminRequest(request, env);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(env, request) });
    }

    if (url.pathname === "/health") {
      const mode = paymentsModeValue(env);
      return withCors(
        jsonResponse({
          ok: true,
          service: "cadiz-bookings",
          mode,
          liveKeyPresent: isLiveStripeSecret(env.STRIPE_SECRET_KEY),
          liveKeyRejected: mode !== "live" && isLiveStripeSecret(env.STRIPE_SECRET_KEY),
        }),
        env,
        request,
      );
    }

    let response: Response;
    try {
      response = await routeApiRequest(request, env, url, ctx);
    } catch (err) {
      console.error(
        JSON.stringify({ unhandled_route_error: true, path: url.pathname, error: err instanceof Error ? err.name : "unknown" }),
      );
      response = jsonResponse({ ok: false, code: "INTERNAL", message: "Something went wrong. Please try again." }, 500);
    }
    return withCors(response, env, request);
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      (async () => {
        try {
          for (const product of [...BARBADOS_BOOKING_PRODUCTS, ...BARCELONA_BOOKING_PRODUCTS]) {
            await liveSupplierCost(product);
          }
        } catch (error) {
          console.warn("cost_refresh_failed", String(error));
        }
        await reconcilePendingStripeFinance(env);
        await syncBookingsToOps(env);
      })(),
    );
  },
} satisfies ExportedHandler<Env>;

export default worker;

function routeApiRequest(request: Request, env: Env, url: URL, ctx?: ExecutionContext): Promise<Response> {
  const route = `${request.method} ${url.pathname}`;
  switch (route) {
    case "POST /api/bookings/request":
      return handlePreviewRequest(request, env);
    case "POST /api/bookings/checkout":
      return handleCreateCheckout(request, env);
    case "GET /api/bookings/session":
      return handleGetCheckoutSession(request, env);
    case "POST /api/stripe/webhook":
      return handleStripeWebhook(request, env, ctx);
    case "POST /api/bookings/operator/confirm":
      return handleOperatorConfirm(request, env);
    case "POST /api/bookings/operator/decline":
      return handleOperatorDecline(request, env);
    case "GET /operator/review":
      return handleOperatorReviewPage(request, env);
    case "POST /operator/review/action":
      return handleOperatorReviewAction(request, env);
    default:
      return Promise.resolve(jsonResponse({ ok: false, code: "NOT_FOUND", message: "Unknown route." }, 404));
  }
}

async function handlePreviewRequest(request: Request, env: Env): Promise<Response> {
  if (paymentsModeValue(env) === "live") {
    return jsonResponse(
      {
        ok: false,
        code: "LIVE_PAYMENTS_BLOCKED",
        message:
          "Live Stripe is not enabled for this Cadiz Worker. Charge-then-refund still requires an explicit production configuration. No payment was taken.",
      },
      503,
    );
  }

  if (paymentsModeValue(env) === "test") {
    return jsonResponse(
      {
        ok: false,
        code: "USE_CHECKOUT",
        message: "Use /api/bookings/checkout for Stripe TEST payments.",
      },
      400,
    );
  }

  const input = await readCheckoutInput(request);
  if (!input.ok) {
    const invalid = invalidCheckoutInputBody(input);
    return jsonResponse(invalid.body, invalid.status);
  }
  const body = input.body;

  const product = findBookingProduct(body.productId);
  if (!product || product.bookingMode !== "request") {
    return jsonResponse({ ok: false, code: "UNKNOWN_PRODUCT", message: "This excursion cannot be requested here." }, 400);
  }

  const customerError = validateCustomer(body.customer);
  if (customerError) return jsonResponse({ ok: false, code: "CUSTOMER", message: customerError }, 400);
  const cruiseError = validateCruise(body.cruise);
  if (cruiseError) return jsonResponse({ ok: false, code: "CRUISE", message: cruiseError }, 400);
  const sailingError = departureError(product, body.cruise);
  if (sailingError) return jsonResponse({ ok: false, code: "DEPARTURE", message: sailingError }, 400);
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
  } catch (error) {
    const message = error instanceof Error ? error.message : "Price could not be calculated.";
    return jsonResponse({ ok: false, code: "PRICE", message }, 400);
  }

  const existing = previewBySession.get(body.bookingSessionId);
  if (existing) {
    const record = previewMemory.get(existing);
    if (record) {
      return jsonResponse({
        ok: true,
        reference: record.reference,
        status: record.status,
        preview: true,
        receivedPath: `${product.receivedPath}?ref=${encodeURIComponent(record.reference)}`,
      });
    }
  }

  const reference = createBookingReference(bookingCoreFor(product));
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
  const record: PreviewRecord = {
    reference,
    status: statusAfterPaymentSuccess("request"),
    productId: product.id,
    amountCents: quote.amountCents,
    currency: quote.currency,
    bookingSessionId: body.bookingSessionId,
    idempotencyKey,
    payload: body,
    createdAt: new Date().toISOString(),
  };
  previewMemory.set(reference, record);
  previewBySession.set(body.bookingSessionId, reference);

  const destinationBrand = destinationBrandFromCore(bookingCoreFor(product));
  const amountLabel = formatMajorMoneyForEmail(quote.amountMajor, quote.currency);
  const customerMail = requestedCustomerEmail({
    reference,
    product,
    cruise: body.cruise,
    guests: body.guests,
    amountLabel,
    customerName: body.customer.name,
    brand: destinationBrand,
  });
  const supplierMail = supplierRequestEmail({
    reference,
    product,
    cruise: body.cruise,
    guests: body.guests,
    customer: {
      name: body.customer.name,
      email: body.customer.email,
      phone: body.customer.phone,
    },
    amountLabel,
    operationalNotes: body.customer.operationalNotes,
  });

  console.info("preview-customer-email", customerMail.subject, customerMail.bodyLines);
  console.info("preview-supplier-email-not-sent", {
    preview: true,
    destinationConfigured: Boolean(product.supplier.notificationEmail),
    routingStatus: product.supplier.routingStatus,
    subject: supplierMail.subject,
  });

  return jsonResponse({
    ok: true,
    reference,
    status: record.status,
    preview: true,
    receivedPath: `${product.receivedPath}?ref=${encodeURIComponent(reference)}&preview=1`,
    emails: {
      customerSubject: customerMail.subject,
      supplierSubject: supplierMail.subject,
    },
  });
}
