import type { BookableProductConfig, GuestCounts } from "../world-booking/types";

/** Customer-facing. Does not mention cost, margin, fees, or the supplier. */
export const COST_GUARD_CLOSED_MESSAGE =
  "Online booking for this excursion is closed while we confirm the price. No payment was taken.";

/**
 * Stripe UK card pricing for the Wow A Tour account.
 * Checked 9 December 2026 at https://stripe.com/gb/pricing/local-payment-methods.
 * International cards are 3.15% + £0.20. Currency conversion adds 2% when the
 * charge currency is not GBP. Cruise passengers paying in USD or EUR are treated
 * as international cards with conversion, because this account settles in GBP.
 * The £0.20 fixed fee is stored in the charge currency at a round amount that
 * does not understate it: 20 pence, 25 euro cents, 30 US cents.
 * Premium cards can cost more. A product can raise percentageBps in its own
 * confidential processingFee when the account's card mix shows that.
 */
export const PROCESSING_FEE_SOURCE =
  "Stripe UK https://stripe.com/gb/pricing/local-payment-methods checked 9 December 2026: international cards 3.15% + £0.20, plus 2% when currency conversion is required. USD and EUR include conversion. Fixed fee does not understate £0.20.";

export type ProcessingFeeModel = {
  percentageBps: number;
  fixedCents: number;
  source: string;
};

export const DEFAULT_PROCESSING_FEES: Record<string, ProcessingFeeModel> = {
  GBP: { percentageBps: 315, fixedCents: 20, source: PROCESSING_FEE_SOURCE },
  EUR: { percentageBps: 515, fixedCents: 25, source: PROCESSING_FEE_SOURCE },
  USD: { percentageBps: 515, fixedCents: 30, source: PROCESSING_FEE_SOURCE },
};

export function processingFeeFor(currency: string, override?: ProcessingFeeModel): ProcessingFeeModel {
  return override ?? DEFAULT_PROCESSING_FEES[currency] ?? DEFAULT_PROCESSING_FEES.USD;
}

/** One Stripe charge: percentage of the amount, rounded to the minor unit, plus one fixed fee. */
export function processingFeeCents(chargeCents: number, model: Pick<ProcessingFeeModel, "percentageBps" | "fixedCents">): number {
  if (chargeCents <= 0) return 0;
  return Math.round((chargeCents * model.percentageBps) / 10_000) + model.fixedCents;
}

const CACHE_MS = 6 * 60 * 60 * 1000;

type LiveCost = { at: number; adult: number; child: number | null };

const cache = new Map<string, LiveCost>();

export function parseSupplierPrices(html: string): {
  adultChargeableCents: number | null;
  childChargeableCents: number | null;
} {
  const sale = html.match(/Sale Price:\s*(?:&#36;|\$)\s*([0-9]+\.[0-9]{2})/i);
  const listed = html.match(/class="tour-price"[\s\S]{0,180}?(?:&#36;|\$)\s*([0-9]+\.[0-9]{2})/i);
  const adult = sale?.[1] ?? listed?.[1] ?? null;
  const child = html.match(/Ages 3 to 12[\s\S]{0,500}?\[(?:&#36;|\$)([0-9]+\.[0-9]{2})\]/i);
  return {
    adultChargeableCents: adult ? Math.round(Number(adult) * 100) : null,
    childChargeableCents: child ? Math.round(Number(child[1]) * 100) : null,
  };
}

function majorToCents(amount: number | null | undefined): number {
  return Math.round((amount ?? 0) * 100);
}

export type PartyEconomics = {
  retailCents: number;
  feeCents: number;
  costCents: number;
  contributionCents: number;
  minimumContributionCents: number;
  costKnown: boolean;
};

/**
 * Retail minus the card fee, then minus the verified supplier cost.
 * A live chargeable price can only raise the stored cost, never lower it.
 * Returns costKnown false when no verified cost is stored. That does not close the product.
 */
export function partyEconomics(
  product: BookableProductConfig,
  guests: GuestCounts,
  live?: { adult?: number; child?: number | null } | null,
): PartyEconomics {
  const guard = product.costGuard;
  const fallback = product.expectedSupplierCostPerPayingGuestCents;
  const adultCost = guard
    ? Math.max(guard.adultCostCents, live?.adult ?? 0)
    : fallback ?? null;
  const childCost = guard
    ? guard.childCostCents == null
      ? null
      : Math.max(guard.childCostCents, live?.child ?? 0)
    : fallback ?? null;
  const adultRetail = majorToCents(product.pricing.adultAmount);
  const childRetail = majorToCents(product.pricing.childAmount);
  const retailCents = adultRetail * guests.adults + (guests.children > 0 ? childRetail * guests.children : 0);
  const costKnown = adultCost != null && (guests.children === 0 || childCost != null);
  const costCents =
    (adultCost ?? 0) * guests.adults + (guests.children > 0 ? (childCost ?? 0) * guests.children : 0);
  const fee = processingFeeFor(product.pricing.currency, guard?.processingFee);
  const feeCents = processingFeeCents(retailCents, fee);
  return {
    retailCents,
    feeCents,
    costCents,
    contributionCents: retailCents - feeCents - costCents,
    minimumContributionCents: guard?.minimumContributionCents ?? 0,
    costKnown,
  };
}

/**
 * Refuse before a reservation is created when the contribution after the card
 * fee is below the configured minimum. Unknown cost does not close the booking.
 */
export function contributionGuardMessage(
  product: BookableProductConfig,
  guests: GuestCounts,
  live?: { adult?: number; child?: number | null } | null,
): string | null {
  const economics = partyEconomics(product, guests, live);
  if (!economics.costKnown) return null;
  if (economics.contributionCents < economics.minimumContributionCents) return COST_GUARD_CLOSED_MESSAGE;
  return null;
}

/** Existing cron and checkout share this. The cache lasts six hours in the current isolate. */
export async function liveSupplierCost(
  product: BookableProductConfig,
): Promise<{ adult: number; child: number | null } | null> {
  const page = product.costGuard?.supplierPricePage;
  if (!page) return null;
  const hit = cache.get(product.id);
  if (hit && Date.now() - hit.at < CACHE_MS) return { adult: hit.adult, child: hit.child };
  try {
    const response = await fetch(page, {
      signal: AbortSignal.timeout(2500),
      headers: { "user-agent": "WowATourCostCheck/1.0 (info@wowatour.com)" },
    });
    if (!response.ok) return hit ? { adult: hit.adult, child: hit.child } : null;
    const parsed = parseSupplierPrices(await response.text());
    const next: LiveCost = {
      at: Date.now(),
      adult: parsed.adultChargeableCents ?? 0,
      child: parsed.childChargeableCents,
    };
    cache.set(product.id, next);
    if (contributionGuardMessage(product, { adults: 1, children: 0, infants: 0 }, { adult: next.adult, child: next.child })) {
      console.warn("cost_guard_would_close", product.id);
    }
    return { adult: next.adult, child: next.child };
  } catch (error) {
    console.warn("cost_refresh_failed", product.id, String(error));
    return hit ? { adult: hit.adult, child: hit.child } : null;
  }
}
