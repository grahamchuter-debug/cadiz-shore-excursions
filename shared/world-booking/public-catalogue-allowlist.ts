/**
 * Explicit allowlist for any future public catalogue projection (local sites,
 * Cruise All Set, partner feeds). Anything not listed here is confidential by
 * default — including supplier cost, contribution, margin, commission,
 * fulfilment instructions, supplier contacts and purchasing-channel tactics.
 *
 * This is documentation-as-code for Operation 30 distribution readiness.
 * It is not a publishing platform.
 */

/** Fields that may appear in a customer-facing or CAS public product record. */
export const PUBLIC_CATALOGUE_FIELDS = [
  "masterProductId",
  "websiteProductId",
  "slug",
  "name",
  "destinationId",
  "authorityProductUrl",
  "bookingUrl",
  "canonicalAuthorityUrl",
  "channelEligibility",
  "durationLabel",
  "sellingPrice",
  "currency",
  "ageBands",
  "minimumAge",
  "inclusions",
  "exclusions",
  "customerCancellation",
  "customerMeetingInstructions",
  "availability",
  "departureRuleRef",
  "photoRefs",
  "photoAttribution",
  "contentOverrides",
  "salesChannel",
  "campaignAttribution",
] as const;

export type PublicCatalogueField = (typeof PUBLIC_CATALOGUE_FIELDS)[number];

/** Fields that must never enter customer pages, public JSON, CAS feeds or partner exports. */
export const CONFIDENTIAL_CATALOGUE_FIELDS = [
  "supplierCost",
  "expectedSupplierCostPerPayingGuestCents",
  "costGuard",
  "minimumContributionCents",
  "supplierPricePage",
  "processingFee",
  "percentageBps",
  "fixedCents",
  "commercialOverride",
  "acceptedStandardRateCents",
  "approver",
  "contribution",
  "commission",
  "margin",
  "fulfilmentInstruction",
  "supplierReferenceNotes",
  "pendingCommercialRules",
  "supplierEmail",
  "supplierPhone",
  "localOperatorContacts",
  "purchasingChannelTactics",
  "fallbackSuppliers",
  "howToBookInstructions",
  "operationalWarnings",
] as const;

export type ConfidentialCatalogueField = (typeof CONFIDENTIAL_CATALOGUE_FIELDS)[number];

const CONFIDENTIAL_TEXT_PATTERN =
  /supplier cost|expected contribution|contribution is|wholesale|commission\s*\d|margin under|invoiced cost|£47|£45|£55|£22|€67|€62\.50|€37\.50|€130\.82|€48 per|€28 per|USD 98\.99|USD 78\.99|USD 199\.99|USD 76\.99|USD 10\.01|USD 51\.01|USD 8\.01/i;

/** True when customer-facing copy appears to contain confidential commercial data. */
export function looksConfidentialCustomerCopy(text: string): boolean {
  return CONFIDENTIAL_TEXT_PATTERN.test(text);
}

export function isPublicCatalogueField(field: string): field is PublicCatalogueField {
  return (PUBLIC_CATALOGUE_FIELDS as readonly string[]).includes(field);
}
