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
  const child = html.match(/Ages \d+ to \d+[\s\S]{0,500}?\[(?:&#36;|\$)([0-9]+\.[0-9]{2})\]/i);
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

export type CostGuardReview = {
  /** Null when a new reservation may continue. */
  message: string | null;
  /** The approved standard rate would be negative, and the recorded approval keeps the booking open. */
  overrideApplied: boolean;
  /** The live cost is above the approved standard-rate fallback. */
  priceIncreaseBeyondOverride: boolean;
  /** This review never rewrites a reservation already stored. */
  existingReservations: "unchanged";
  expectedCostCents: number | null;
  liveCostCents: number | null;
  approvedFallbackCents: number | null;
  economics: PartyEconomics;
};

type Band = { evaluated: number | null; withinFallback: boolean; beyond: boolean };

function bandCost(expected: number | null, live: number | null | undefined, ceiling: number | null): Band {
  if (expected == null) return { evaluated: null, withinFallback: false, beyond: false };
  if (live == null || live <= expected) return { evaluated: expected, withinFallback: false, beyond: false };
  if (ceiling != null && live <= ceiling) return { evaluated: expected, withinFallback: true, beyond: false };
  return { evaluated: live, withinFallback: false, beyond: ceiling != null && live > ceiling };
}

/**
 * Retail minus the card fee, then minus the cost the guard is allowed to use.
 * The guard uses the expected cost. A live price can raise that cost only when
 * it is above an approved standard-rate fallback, or when no fallback is recorded.
 * A live price never lowers the stored cost. Unknown cost does not close the product.
 */
export function partyEconomics(
  product: BookableProductConfig,
  guests: GuestCounts,
  live?: { adult?: number; child?: number | null } | null,
): PartyEconomics {
  return reviewCostGuard(product, guests, live).economics;
}

export function reviewCostGuard(
  product: BookableProductConfig,
  guests: GuestCounts,
  live?: { adult?: number; child?: number | null } | null,
): CostGuardReview {
  const guard = product.costGuard;
  const fallback = product.expectedSupplierCostPerPayingGuestCents ?? null;
  const ceiling = guard?.commercialOverride?.acceptedStandardRateCents ?? null;
  const adult = guard
    ? bandCost(guard.adultCostCents, live?.adult, ceiling)
    : bandCost(fallback, null, null);
  const childExpected = guard ? guard.childCostCents : fallback;
  const child = guests.children > 0 ? bandCost(childExpected, guard ? live?.child : null, null) : { evaluated: 0, withinFallback: false, beyond: false };
  const adultRetail = majorToCents(product.pricing.adultAmount);
  const childRetail = majorToCents(product.pricing.childAmount);
  const retailCents = adultRetail * guests.adults + (guests.children > 0 ? childRetail * guests.children : 0);
  const costKnown = adult.evaluated != null && (guests.children === 0 || child.evaluated != null);
  const costCents = (adult.evaluated ?? 0) * guests.adults + (guests.children > 0 ? (child.evaluated ?? 0) * guests.children : 0);
  const fee = processingFeeFor(product.pricing.currency, guard?.processingFee);
  const feeCents = processingFeeCents(retailCents, fee);
  const minimumContributionCents = guard?.minimumContributionCents ?? 0;
  const economics: PartyEconomics = {
    retailCents,
    feeCents,
    costCents,
    contributionCents: retailCents - feeCents - costCents,
    minimumContributionCents,
    costKnown,
  };
  const liveAdult = live?.adult ?? null;
  const liveCostCents = liveAdult == null ? null : liveAdult * guests.adults + (guests.children > 0 ? (live?.child ?? child.evaluated ?? 0) * guests.children : 0);
  const atLiveContribution = liveCostCents == null ? null : retailCents - feeCents - liveCostCents;
  const overrideApplied = adult.withinFallback && atLiveContribution != null && atLiveContribution < minimumContributionCents;
  const priceIncreaseBeyondOverride = adult.beyond || child.beyond;
  const negative = costKnown && economics.contributionCents < minimumContributionCents;
  return {
    message: negative ? COST_GUARD_CLOSED_MESSAGE : null,
    overrideApplied,
    priceIncreaseBeyondOverride,
    existingReservations: "unchanged",
    expectedCostCents: guard?.adultCostCents ?? fallback,
    liveCostCents: liveAdult,
    approvedFallbackCents: ceiling,
    economics,
  };
}

/**
 * Refuse before a reservation is created when the contribution after the card
 * fee is below the configured minimum and no recorded approval covers it.
 * Unknown cost does not close the booking. An approved standard-rate fallback
 * does not close it either.
 */
export function contributionGuardMessage(
  product: BookableProductConfig,
  guests: GuestCounts,
  live?: { adult?: number; child?: number | null } | null,
): string | null {
  return reviewCostGuard(product, guests, live).message;
}

/** Server log only. Amounts stay out of the customer response. Existing reservations are not updated. */
export function logCostGuardReview(productId: string, review: CostGuardReview): void {
  if (review.priceIncreaseBeyondOverride) {
    console.error("ops_alert", {
      kind: "supplier_price_above_approved_fallback",
      productId,
      expectedCostCents: review.expectedCostCents,
      liveCostCents: review.liveCostCents,
      approvedFallbackCents: review.approvedFallbackCents,
      existingReservations: review.existingReservations,
    });
  }
  if (review.overrideApplied) console.warn("cost_guard_override", productId);
  if (review.message && !review.priceIncreaseBeyondOverride) console.warn("cost_guard_would_close", productId);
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
    logCostGuardReview(
      product.id,
      reviewCostGuard(product, { adults: 1, children: 0, infants: 0 }, { adult: next.adult, child: next.child }),
    );
    return { adult: next.adult, child: next.child };
  } catch (error) {
    console.warn("cost_refresh_failed", product.id, String(error));
    return hit ? { adult: hit.adult, child: hit.child } : null;
  }
}
