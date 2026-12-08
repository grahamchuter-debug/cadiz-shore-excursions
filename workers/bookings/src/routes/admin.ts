/**
 * Cadiz booking admin — served only behind Cloudflare Access.
 *
 * Every request is authenticated by verifying the Access JWT (see access-auth.ts).
 * Passenger decryption is audited before plaintext is rendered; if the audit
 * write fails, passenger details are withheld.
 */
import { findVerifiedSupplierDeparture } from "../../../../shared/destinations/cadiz-departures";
import { findBookingProduct } from "../../../../shared/destinations/catalogue";
import { formatHumanBookingDate, guestCountLabel } from "../../../../shared/world-booking";
import type { BookingPassenger } from "../../../../shared/world-booking/types";
import { authenticateAccessRequest } from "../access-auth";
import { reconcileBookingStripeFinance } from "../stripe-reconcile";
import { enteredCustomerName, paymentRecordNameIfDifferent } from "../customer-name";
import { getBookingByReference, listAdminBookings, type BookingListRow, type BookingRow } from "../db";
import { formatMajorMoneyForEmail } from "../logic";
import { confirmBooking, declineBooking, guestsFromBooking } from "../operator-actions";
import { listOperatorAudit, recordOperatorAudit, type OperatorAuditRow } from "../operator-tokens";
import { decryptPassengers } from "../passenger-crypto";

const REFERENCE_PATTERN = /^[A-Z0-9][A-Z0-9-]{3,39}$/;

const NOTICES: Record<string, string> = {
  confirmed: "Booking confirmed. The customer confirmation email has been queued.",
  declined: "Booking declined and the full refund succeeded. The customer refund email has been queued.",
  refund_pending: "Booking declined. Stripe is still processing the refund. The customer refund email has been queued.",
  duplicate: "No change — this booking had already been actioned.",
};

const PAGE = {
  navy: "#12304f",
  sand: "#eef4fb",
  border: "#d7e5f5",
  text: "#101828",
  muted: "#4a5565",
  white: "#ffffff",
  danger: "#991b1b",
  dangerBg: "#fef2f2",
  ok: "#14532d",
  okBg: "#f0fdf4",
} as const;

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function securityHeaders(): Record<string, string> {
  return {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store, max-age=0",
    pragma: "no-cache",
    "x-robots-tag": "noindex, nofollow, noarchive",
    // same-origin (not no-referrer) so browsers still send Origin on our own form POSTs.
    "referrer-policy": "same-origin",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "content-security-policy":
      "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  };
}

function htmlPage(title: string, body: string, actor: string | null, status = 200): Response {
  const signedIn = actor
    ? `<div class="topbar"><span>Signed in as ${escapeHtml(actor)}</span><span><a href="/admin/bookings">All bookings</a> · <a href="/cdn-cgi/access/logout">Sign out</a></span></div>`
    : "";
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow, noarchive">
  <title>${escapeHtml(title)} · Cadiz admin</title>
  <style>
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#f6f8fb; color:${PAGE.text}; }
    .wrap { max-width:1240px; margin:0 auto; padding:24px 16px 48px; }
    .table-scroll { overflow-x:auto; }
    .flag { display:inline-block; margin-top:4px; padding:3px 8px; border-radius:6px; background:${PAGE.dangerBg}; color:${PAGE.danger}; font-size:0.75rem; font-weight:700; }
    .filters { display:flex; flex-wrap:wrap; gap:8px; margin:4px 0 16px; }
    .filters a { padding:6px 12px; border-radius:999px; border:1px solid ${PAGE.border}; text-decoration:none; font-size:0.85rem; }
    .filters a.active { background:${PAGE.navy}; color:${PAGE.white}; border-color:${PAGE.navy}; }
    .small { font-size:0.82rem; color:${PAGE.muted}; }
    .topbar { display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:0.85rem; color:${PAGE.muted}; margin-bottom:12px; }
    .card { background:${PAGE.white}; border:1px solid ${PAGE.border}; border-radius:16px; padding:24px; margin-bottom:16px; }
    h1 { margin:0 0 8px; font-size:1.5rem; color:${PAGE.navy}; }
    h2 { margin:0 0 12px; font-size:1.1rem; color:${PAGE.navy}; }
    a { color:${PAGE.navy}; }
    .eyebrow { font-size:0.75rem; letter-spacing:0.12em; text-transform:uppercase; color:${PAGE.muted}; font-weight:700; }
    .badge { display:inline-block; margin:8px 0 12px; padding:6px 12px; border-radius:999px; background:${PAGE.sand}; color:${PAGE.navy}; font-size:0.75rem; font-weight:700; letter-spacing:0.05em; text-transform:uppercase; }
    dl { display:grid; grid-template-columns:max-content 1fr; gap:8px 16px; margin:0; }
    dt { font-size:0.75rem; letter-spacing:0.08em; text-transform:uppercase; color:${PAGE.muted}; padding-top:2px; }
    dd { margin:0; font-weight:600; word-break:break-word; }
    table { width:100%; border-collapse:collapse; font-size:0.92rem; }
    th, td { text-align:left; padding:8px 10px; border-top:1px solid ${PAGE.border}; vertical-align:top; }
    th { font-size:0.72rem; letter-spacing:0.08em; text-transform:uppercase; color:${PAGE.muted}; border-top:none; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .actions { display:flex; flex-wrap:wrap; gap:12px; margin-top:8px; }
    .btn { display:inline-block; text-align:center; padding:12px 18px; border-radius:999px; border:none; font-size:0.95rem; font-weight:700; text-decoration:none; cursor:pointer; }
    .btn-primary { background:${PAGE.navy}; color:${PAGE.white}; }
    .btn-danger { background:${PAGE.danger}; color:${PAGE.white}; }
    .btn-secondary { background:${PAGE.white}; color:${PAGE.navy}; border:1px solid ${PAGE.border}; }
    .panel { padding:14px 16px; border-radius:12px; background:${PAGE.sand}; margin-bottom:16px; }
    .panel-danger { background:${PAGE.dangerBg}; color:${PAGE.danger}; }
    .panel-ok { background:${PAGE.okBg}; color:${PAGE.ok}; }
    .muted { color:${PAGE.muted}; font-size:0.92rem; line-height:1.5; }
    form { margin:0; }
    input[type=text] { padding:10px 12px; border:1px solid ${PAGE.border}; border-radius:10px; font-size:1rem; min-width:260px; text-transform:uppercase; }
  </style>
</head>
<body>
  <div class="wrap">${signedIn}${body}</div>
</body>
</html>`;
  return new Response(html, { status, headers: securityHeaders() });
}

function errorPage(title: string, message: string, status: number, actor: string | null): Response {
  return htmlPage(
    title,
    `<div class="card"><div class="eyebrow">Cadiz booking admin</div><h1>${escapeHtml(title)}</h1><p class="muted">${escapeHtml(message)}</p></div>`,
    actor,
    status,
  );
}

function redirect(location: string): Response {
  return new Response(null, { status: 303, headers: { ...securityHeaders(), location } });
}

function normaliseReference(raw: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const reference = decoded.trim().toUpperCase();
  return REFERENCE_PATTERN.test(reference) ? reference : null;
}

function isSameOriginPost(request: Request): boolean {
  const origin = request.headers.get("Origin");
  if (origin) return origin === new URL(request.url).origin;
  return request.headers.get("Sec-Fetch-Site") === "same-origin";
}

function statusLabel(booking: Pick<BookingRow, "status" | "payment_status">): string {
  if (booking.status === "confirmed") return "Confirmed";
  if (booking.status === "supplier_declined" || booking.payment_status === "refunded") return "Declined · Refunded";
  if (booking.payment_status === "refund_pending") return "Declined · Refund pending";
  if (booking.payment_status === "paid") return "Paid · Supplier confirmation required";
  return `${booking.status} · ${booking.payment_status}`;
}

type AdminView = "all" | "awaiting" | "upcoming" | "past";

const VIEWS: Array<[AdminView, string]> = [
  ["all", "All bookings"],
  ["awaiting", "Awaiting decision"],
  ["upcoming", "Upcoming tours"],
  ["past", "Past tours"],
];

/** Calendar date at the port (YYYY-MM-DD) — tour dates are local Cadiz dates. */
export function cadizToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(now);
}

function tourDatePassed(booking: Pick<BookingRow, "cruise_date">, today: string): boolean {
  return booking.cruise_date < today;
}

function needsPastDateReview(booking: Pick<BookingRow, "cruise_date" | "status" | "payment_status">, today: string): boolean {
  return isAwaitingDecision(booking) && tourDatePassed(booking, today);
}

const PAST_DATE_FLAG = "Tour date passed — needs review";

function isAwaitingDecision(booking: Pick<BookingRow, "status" | "payment_status">): boolean {
  return (
    booking.payment_status === "paid" &&
    (booking.status === "requested" || booking.status === "supplier_confirmation_pending")
  );
}

function bookingPath(reference: string): string {
  return `/admin/bookings/${encodeURIComponent(reference)}`;
}

function parseView(raw: string | null): AdminView {
  return VIEWS.some(([view]) => view === raw) ? (raw as AdminView) : "all";
}

function matchesView(booking: BookingListRow, view: AdminView, today: string): boolean {
  if (view === "awaiting") return isAwaitingDecision(booking);
  if (view === "upcoming") return !tourDatePassed(booking, today);
  if (view === "past") return tourDatePassed(booking, today);
  return true;
}

function listMoney(booking: Pick<BookingRow, "amount_total_cents" | "currency">): string {
  return formatMajorMoneyForEmail(Math.round(booking.amount_total_cents / 100), booking.currency);
}

function bookingListRowHtml(b: BookingListRow, today: string): string {
  const flag = needsPastDateReview(b, today) ? `<br><span class="flag">${escapeHtml(PAST_DATE_FLAG)}</span>` : "";
  const passports = b.passengers_count > 0 ? `<br><span class="small">${b.passengers_count} passport record${b.passengers_count === 1 ? "" : "s"}</span>` : "";
  return `<tr>
        <td class="mono"><a href="${bookingPath(b.booking_reference)}">${escapeHtml(b.booking_reference)}</a></td>
        <td>${escapeHtml(b.cruise_date)}</td>
        <td>${escapeHtml(b.product_name)}</td>
        <td>${escapeHtml(b.ship_name)}</td>
        <td>${escapeHtml(enteredCustomerName(b) || "Not supplied")}</td>
        <td>${escapeHtml(b.customer_email)}<br><span class="small">${escapeHtml(b.customer_phone || "No phone")}</span></td>
        <td>${b.guest_count}${passports}</td>
        <td>${escapeHtml(listMoney(b))}</td>
        <td>${escapeHtml(statusLabel(b))}${flag}</td>
      </tr>`;
}

async function searchPage(url: URL, env: Env, actor: string): Promise<Response> {
  const rawRef = url.searchParams.get("ref");
  let searchError = "";
  if (rawRef !== null) {
    const reference = normaliseReference(rawRef);
    if (reference) return redirect(bookingPath(reference));
    searchError = "Enter a booking reference such as W2CDZ-ABCD1234.";
  }

  const today = cadizToday();
  const view = parseView(url.searchParams.get("view"));
  const bookings = await listAdminBookings(env);
  const awaiting = bookings.filter((b) => isAwaitingDecision(b));
  const pastDue = awaiting.filter((b) => tourDatePassed(b, today));
  const visible = bookings.filter((b) => matchesView(b, view, today));
  const rows = visible.map((b) => bookingListRowHtml(b, today)).join("");
  const filters = VIEWS.map(
    ([key, label]) =>
      `<a href="/admin/bookings${key === "all" ? "" : `?view=${key}`}"${key === view ? ' class="active" aria-current="page"' : ""}>${escapeHtml(label)}</a>`,
  ).join("");

  return htmlPage(
    "Bookings",
    `<div class="card">
      <div class="eyebrow">Cadiz booking admin</div>
      <h1>Bookings</h1>
      <p class="muted">${bookings.length} paid booking${bookings.length === 1 ? "" : "s"} · ${awaiting.length} awaiting decision${pastDue.length ? ` · <strong>${pastDue.length} with tour date passed</strong>` : ""}</p>
      ${searchError ? `<div class="panel panel-danger">${escapeHtml(searchError)}</div>` : ""}
      <form method="GET" action="/admin/bookings" class="actions">
        <input type="text" name="ref" placeholder="W2CDZ-XXXXXXXX" autocomplete="off" required>
        <button class="btn btn-primary" type="submit">Open booking</button>
      </form>
    </div>
    <div class="card">
      <nav class="filters" aria-label="Filter bookings">${filters}</nav>
      ${
        rows
          ? `<div class="table-scroll"><table><thead><tr><th>Reference</th><th>Tour date</th><th>Excursion</th><th>Ship</th><th>Customer</th><th>Contact</th><th>Guests</th><th>Paid</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>`
          : `<p class="muted">No bookings in this view.</p>`
      }
    </div>`,
    actor,
  );
}

function passengerTable(passengers: BookingPassenger[]): string {
  const rows = passengers
    .map(
      (p, i) => `<tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(p.fullName)}</td>
        <td class="mono">${escapeHtml(p.passportNumber)}</td>
        <td>${escapeHtml(p.nationality)}</td>
        <td>${escapeHtml(p.dateOfBirth)}</td>
      </tr>`,
    )
    .join("");
  return `<table><thead><tr><th>#</th><th>Full name</th><th>Passport / document no.</th><th>Nationality</th><th>Date of birth</th></tr></thead><tbody>${rows}</tbody></table>`;
}

async function passengersSection(booking: BookingRow, env: Env, actor: string): Promise<string> {
  const heading = `<h2>Passenger details</h2>`;
  if (booking.passengers_redacted_at) {
    return `${heading}<p class="muted">Passenger details were redacted on ${escapeHtml(booking.passengers_redacted_at)}.</p>`;
  }
  if (!booking.passengers_encrypted) {
    return `${heading}<p class="muted">No passenger details were collected for this booking.</p>`;
  }

  const audit = {
    bookingReference: booking.booking_reference,
    actionType: "view_passengers" as const,
    source: "access" as const,
    actor,
  };

  try {
    await recordOperatorAudit(env, { ...audit, result: "viewed", detail: `${booking.passengers_count} passengers` });
  } catch (err) {
    console.error("admin_passenger_audit_failed", { reference: booking.booking_reference, error: String(err).slice(0, 200) });
    return `${heading}<div class="panel panel-danger">Passenger details are withheld because this access could not be recorded in the audit log. Try again shortly.</div>`;
  }

  let passengers: BookingPassenger[];
  try {
    passengers = await decryptPassengers(booking.passengers_encrypted, env.PASSENGER_DATA_ENCRYPTION_KEY);
  } catch {
    await recordOperatorAudit(env, { ...audit, result: "decrypt_failed" }).catch(() => undefined);
    return `${heading}<div class="panel panel-danger">Passenger details could not be decrypted. Check the PASSENGER_DATA_ENCRYPTION_KEY secret.</div>`;
  }
  if (!passengers.length) {
    return `${heading}<p class="muted">No passenger details were collected for this booking.</p>`;
  }

  return `${heading}<p class="muted">Confidential — for monument admission only. Do not copy into email. This view has been logged against ${escapeHtml(actor)}.</p>${passengerTable(passengers)}`;
}

function auditSection(entries: OperatorAuditRow[]): string {
  if (!entries.length) return `<h2>Access &amp; action log</h2><p class="muted">No entries yet.</p>`;
  const rows = entries
    .map(
      (e) => `<tr>
        <td class="mono">${escapeHtml(e.created_at.replace("T", " ").replace(/\.\d+Z$/, "Z"))}</td>
        <td>${escapeHtml(e.actor ?? `(${e.source})`)}</td>
        <td>${escapeHtml(e.action_type)}</td>
        <td>${escapeHtml(e.result)}</td>
      </tr>`,
    )
    .join("");
  return `<h2>Access &amp; action log</h2><table><thead><tr><th>When (UTC)</th><th>Who</th><th>Action</th><th>Result</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function bookingDetails(booking: BookingRow, guestsLabel: string, amountLabel: string): string {
  const rows: Array<[string, string]> = [
    ["Reference", booking.booking_reference],
    ["Excursion", booking.product_name],
    ["Tour date", formatHumanBookingDate(booking.cruise_date)],
    ["Ship", booking.ship_name],
    ["Guests", guestsLabel],
  ];
  const verifiedDeparture = findVerifiedSupplierDeparture(
    booking.cruise_date,
    booking.ship_name,
    booking.ship_slug || "",
  );
  if (verifiedDeparture) {
    rows.splice(4, 0, ["Departure", `${verifiedDeparture.departureTime} local time`]);
  }
  rows.push(["Customer (lead passenger)", enteredCustomerName(booking) || "Not supplied"]);
  const paymentName = paymentRecordNameIfDifferent(booking);
  if (paymentName) rows.push(["Name on payment record", paymentName]);
  rows.push(
    ["Email", booking.customer_email],
    ["Mobile / WhatsApp", booking.customer_phone || "Not supplied"],
    ["Payment", `${amountLabel} · ${booking.payment_status}`],
    ["Stripe payment", booking.stripe_payment_intent_id ?? "Not recorded"],
    ["Booked", booking.created_at],
  );
  if (booking.cancellation_display_label || booking.cancellation_deadline_local) {
    rows.push([
      "Free cancellation until",
      booking.cancellation_display_label?.replace(/^Free cancellation until\s+/i, "") ||
        `${booking.cancellation_deadline_local?.replace("T", " ")} (${booking.cancellation_deadline_timezone})`,
    ]);
  }
  if (booking.stripe_reconciliation_status) {
    const currency = booking.stripe_fx_currency || booking.currency;
    const money = (cents: number | null) =>
      cents == null ? "—" : formatMajorMoneyForEmail(Math.round(cents / 100), currency);
    rows.push(
      ["Stripe reconciliation", booking.stripe_reconciliation_status],
      ["Gross / fee / net", `${money(booking.stripe_gross_cents)} / ${money(booking.stripe_fee_cents)} / ${money(booking.stripe_net_cents)}`],
      ["Funds available", booking.stripe_available_on ?? "Pending"],
      ["Balance transaction", booking.stripe_balance_transaction_id ?? "Not recorded"],
      ["Payout status", booking.stripe_payout_status ?? "Unknown"],
    );
    if (booking.contribution_cents != null) {
      rows.push(["Contribution after fees", money(booking.contribution_cents)]);
    }
  }
  if (booking.internal_test === 1 || /\bINTERNAL TEST\b/i.test(booking.operational_notes ?? "")) {
    rows.push(["Internal test", "Yes — exclude from commercial performance reporting"]);
  }
  if (booking.operational_notes?.trim()) rows.push(["Customer notes", booking.operational_notes.trim()]);
  return `<dl>${rows.map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`).join("")}</dl>`;
}

async function bookingPage(reference: string, url: URL, env: Env, actor: string): Promise<Response> {
  let booking = await getBookingByReference(env, reference);
  if (!booking) return errorPage("Booking not found", `No booking with reference ${reference}.`, 404, actor);

  if (
    url.searchParams.get("reconcile") === "1" &&
    booking.payment_status === "paid" &&
    booking.stripe_reconciliation_status !== "reconciled"
  ) {
    try {
      await reconcileBookingStripeFinance(env, booking);
      booking = (await getBookingByReference(env, reference)) ?? booking;
    } catch (err) {
      console.warn("admin_stripe_reconcile_failed", String(err));
    }
  }

  const product = findBookingProduct(booking.product_id);
  const guestsLabel = product ? guestCountLabel(product, guestsFromBooking(booking)) : String(booking.guest_count);
  const amountLabel = formatMajorMoneyForEmail(Math.round(booking.amount_total_cents / 100), booking.currency);
  const path = bookingPath(booking.booking_reference);

  if (url.searchParams.get("step") === "decline") {
    if (!isAwaitingDecision(booking)) return redirect(path);
    return htmlPage(
      "Decline booking",
      `<div class="card">
        <div class="eyebrow">Cadiz booking admin</div>
        <h1>Decline ${escapeHtml(booking.booking_reference)} and refund ${escapeHtml(amountLabel)}?</h1>
        <div class="panel panel-danger">This marks the excursion as unavailable, issues a full Stripe refund to the customer's card, and emails the customer. It cannot be undone.</div>
        ${bookingDetails(booking, guestsLabel, amountLabel)}
        <form class="actions" method="POST" action="${path}/decline" style="margin-top:16px;">
          <input type="hidden" name="confirmRefund" value="yes">
          <button class="btn btn-danger" type="submit">Decline &amp; refund ${escapeHtml(amountLabel)}</button>
          <a class="btn btn-secondary" href="${path}">Back</a>
        </form>
      </div>`,
      actor,
    );
  }

  const notice = NOTICES[url.searchParams.get("notice") ?? ""];
  const pastDateHtml = needsPastDateReview(booking, cadizToday())
    ? `<div class="panel panel-danger"><strong>${escapeHtml(PAST_DATE_FLAG)}.</strong> This tour date has passed and the booking was never confirmed or declined. Check with the supplier and the customer whether the excursion went ahead before choosing an action.</div>`
    : "";
  const passengersHtml = await passengersSection(booking, env, actor);
  const auditEntries = await listOperatorAudit(env, booking.booking_reference, 25);

  const verifiedDeparture = findVerifiedSupplierDeparture(
    booking.cruise_date,
    booking.ship_name,
    booking.ship_slug || "",
  );
  const fulfilmentNote = verifiedDeparture
    ? `Book ${verifiedDeparture.supplier} ${verifiedDeparture.supplierProductCode} for ${booking.ship_name} on ${formatHumanBookingDate(booking.cruise_date)}, departing ${verifiedDeparture.departureTime} local time. Supplier availability was manually verified by ${verifiedDeparture.verifiedBy}.`
    : "Check availability with the local supplier before confirming.";
  const actionsHtml = isAwaitingDecision(booking)
    ? `<h2>Action</h2>
       <p class="muted">${escapeHtml(fulfilmentNote)}</p>
       <div class="actions">
         <form method="POST" action="${path}/confirm"><button class="btn btn-primary" type="submit">Confirm booking</button></form>
         <a class="btn btn-danger" href="${path}?step=decline">Decline &amp; refund…</a>
       </div>`
    : `<h2>Action</h2><p class="muted">No action available — this booking is ${escapeHtml(statusLabel(booking).toLowerCase())}.</p>`;

  return htmlPage(
    booking.booking_reference,
    `${notice ? `<div class="panel panel-ok">${escapeHtml(notice)}</div>` : ""}
    ${pastDateHtml}
    <div class="card">
      <div class="eyebrow">Cadiz booking admin</div>
      <h1>${escapeHtml(booking.booking_reference)}</h1>
      <div class="badge">${escapeHtml(statusLabel(booking))}</div>
      ${bookingDetails(booking, guestsLabel, amountLabel)}
    </div>
    <div class="card">${passengersHtml}</div>
    <div class="card">${actionsHtml}</div>
    <div class="card">${auditSection(auditEntries)}</div>`,
    actor,
  );
}

async function readForm(request: Request): Promise<URLSearchParams> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/x-www-form-urlencoded")) {
    return new URLSearchParams(await request.text());
  }
  return new URLSearchParams();
}

async function handleAction(
  request: Request,
  env: Env,
  reference: string,
  action: "confirm" | "decline",
  actor: string,
): Promise<Response> {
  const ctx = { source: "access" as const, actor };
  if (action === "confirm") {
    const result = await confirmBooking(env, reference, ctx);
    if (!result.ok) return errorPage("Could not confirm", result.message, result.httpStatus, actor);
    return redirect(`${bookingPath(reference)}?notice=${result.duplicate ? "duplicate" : "confirmed"}`);
  }

  const form = await readForm(request);
  if (form.get("confirmRefund") !== "yes") {
    return errorPage("Confirmation required", "Declining and refunding requires the confirmation step.", 400, actor);
  }
  const result = await declineBooking(env, reference, ctx);
  if (!result.ok) return errorPage("Could not decline", result.message, result.httpStatus, actor);
  const notice = result.duplicate ? "duplicate" : result.refunded ? "declined" : "refund_pending";
  return redirect(`${bookingPath(reference)}?notice=${notice}`);
}

export async function handleAdminRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const auth = await authenticateAccessRequest(request, env);
  if (!auth.ok) {
    console.warn(JSON.stringify({ admin_access_denied: true, code: auth.code, method: request.method, path: url.pathname }));
    if (auth.code === "NOT_CONFIGURED") {
      return errorPage("Admin unavailable", "The admin area is not configured on this Worker.", 503, null);
    }
    if (auth.code === "JWKS_UNAVAILABLE") {
      return errorPage("Admin unavailable", "Sign-in could not be verified right now. Try again shortly.", 503, null);
    }
    return errorPage("Access denied", "Sign in through Cloudflare Access to use the booking admin.", 403, null);
  }

  const actor = auth.identity.email;
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (request.method === "GET") {
    if (path === "/admin") return redirect("/admin/bookings");
    if (path === "/admin/bookings") return searchPage(url, env, actor);
    const match = path.match(/^\/admin\/bookings\/([^/]+)$/);
    if (match) {
      const reference = normaliseReference(match[1]!);
      if (!reference) return errorPage("Invalid reference", "That booking reference is not valid.", 400, actor);
      return bookingPage(reference, url, env, actor);
    }
  }

  if (request.method === "POST") {
    const match = path.match(/^\/admin\/bookings\/([^/]+)\/(confirm|decline)$/);
    if (match) {
      if (!isSameOriginPost(request)) {
        return errorPage("Request blocked", "Actions must be submitted from the admin page itself.", 403, actor);
      }
      const reference = normaliseReference(match[1]!);
      if (!reference) return errorPage("Invalid reference", "That booking reference is not valid.", 400, actor);
      return handleAction(request, env, reference, match[2] as "confirm" | "decline", actor);
    }
  }

  return errorPage("Not found", "Unknown admin page.", 404, actor);
}
