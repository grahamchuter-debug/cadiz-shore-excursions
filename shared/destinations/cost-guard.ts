import type { BookableProductConfig, GuestCounts } from "../world-booking/types";

/** Customer-facing. Does not mention cost, margin, or the supplier. */
export const COST_GUARD_CLOSED_MESSAGE =
  "Online booking for this excursion is closed while we confirm the price. No payment was taken.";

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

function dollarsToCents(amount: number | null | undefined): number {
  return Math.round((amount ?? 0) * 100);
}

/**
 * Refuse before a reservation is created when the verified cost is above the
 * retail price, or the contribution is below the configured minimum.
 * A live chargeable price can only raise the stored cost, never lower it.
 */
export function contributionGuardMessage(
  product: BookableProductConfig,
  guests: GuestCounts,
  live?: { adult?: number; child?: number | null } | null,
): string | null {
  const guard = product.costGuard;
  if (!guard) return null;
  const adultCost = Math.max(guard.adultCostCents, live?.adult ?? 0);
  const adultRetail = dollarsToCents(product.pricing.adultAmount);
  if (guests.adults > 0 && adultRetail - adultCost < guard.minimumContributionCents) {
    return COST_GUARD_CLOSED_MESSAGE;
  }
  if (guests.children > 0 && guard.childCostCents != null) {
    const childCost = Math.max(guard.childCostCents, live?.child ?? 0);
    const childRetail = dollarsToCents(product.pricing.childAmount);
    if (childRetail - childCost < guard.minimumContributionCents) return COST_GUARD_CLOSED_MESSAGE;
  }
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
    const retail = dollarsToCents(product.pricing.adultAmount);
    if (next.adult > retail) console.warn("cost_guard_would_close", product.id);
    return { adult: next.adult, child: next.child };
  } catch (error) {
    console.warn("cost_refresh_failed", product.id, String(error));
    return hit ? { adult: hit.adult, child: hit.child } : null;
  }
}
