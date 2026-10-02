/**
 * Sending side of the wowatour-ops direct-booking integration
 * (schema `wowatour.direct-booking.v1`). Framework-free so any direct-booking
 * site Worker can reuse it; the receiving contract lives in wowatour-ops
 * `src/integrations/direct-bookings/contract.ts`.
 *
 * Each push carries the full current state of one booking, so retries,
 * duplicates and out-of-order delivery are harmless. Passenger/passport details
 * are never sent — only a count and a link to the site's Access-protected admin.
 */

export const OPS_SNAPSHOT_SCHEMA = "wowatour.direct-booking.v1";
export const OPS_SYNC_PATH = "/api/integrations/direct-bookings";

export type OpsSyncMode = "off" | "dry_run" | "live";

export function opsSyncMode(value: string | undefined | null): OpsSyncMode {
  const mode = String(value ?? "").trim();
  return mode === "live" || mode === "dry_run" ? mode : "off";
}

export type OpsBookingSnapshot = {
  schema: typeof OPS_SNAPSHOT_SCHEMA;
  source: string;
  booking: {
    reference: string;
    version: string;
    createdAt: string;
    productId: string;
    productName: string;
    serviceDate: string;
    shipName: string | null;
    guests: { adults: number; children: number; infants: number };
    leadCustomer: { name: string; email: string | null; phone: string | null };
    notes: string | null;
    status: string;
    paymentStatus: string;
    amountTotal: string;
    currency: string;
    refundedAmount: string | null;
    supplierConfirmation: { confirmedAt: string; actor: string | null } | null;
    customerConfirmation: { sentAt: string } | null;
    passengerDetailsCount: number;
    adminUrl: string | null;
  };
};

export function centsToAmount(cents: number): string {
  return (Math.round(cents) / 100).toFixed(2);
}

/** Latest of several ISO-8601 UTC instants (lexical order equals time order for toISOString output). */
export function latestInstant(...values: Array<string | null | undefined>): string {
  return values.filter((value): value is string => Boolean(value)).sort().at(-1) ?? new Date(0).toISOString();
}

const encoder = new TextEncoder();

export async function signOpsRequest(secret: string, timestamp: string, rawBody: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${rawBody}`));
  return `v1=${[...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export type OpsFetcher = { fetch(request: Request): Promise<Response> };

export type OpsPushResult =
  | { ok: true; outcome: string }
  | { ok: false; error: string; status: number | null };

export async function pushOpsSnapshot(args: {
  fetcher: OpsFetcher;
  secret: string;
  snapshot: OpsBookingSnapshot;
  dryRun: boolean;
  now?: Date;
  timeoutMs?: number;
}): Promise<OpsPushResult> {
  const body = JSON.stringify(args.snapshot);
  const timestamp = String(Math.floor((args.now ?? new Date()).getTime() / 1000));
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-wowatour-source": args.snapshot.source,
    "x-wowatour-timestamp": timestamp,
    "x-wowatour-signature": await signOpsRequest(args.secret, timestamp, body),
  };
  if (args.dryRun) headers["x-wowatour-dry-run"] = "1";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), args.timeoutMs ?? 10_000);
  try {
    // Host is ignored by a service binding; only the path is routed.
    const response = await args.fetcher.fetch(
      new Request(`https://ops.internal${OPS_SYNC_PATH}`, { method: "POST", headers, body, signal: controller.signal }),
    );
    const json = (await response.json().catch(() => null)) as { ok?: boolean; outcome?: string; error?: string } | null;
    if (response.ok && json?.ok && typeof json.outcome === "string") {
      return { ok: true, outcome: json.outcome };
    }
    return { ok: false, error: String(json?.error ?? `http_${response.status}`).slice(0, 200), status: response.status };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.name : "fetch_failed", status: null };
  } finally {
    clearTimeout(timer);
  }
}
