/**
 * World 2.0 booking contract — shared by destination sites and booking Workers.
 *
 * Destination-specific values live in configuration. Do not branch on
 * destination slug in platform code unless a port-specific constraint
 * cannot be expressed as data.
 */

import type { CustomerCancellationPolicy } from "./cancellation";

export type { CustomerCancellationPolicy } from "./cancellation";

export type BookingMode = "instant" | "request" | "enquire";

/**
 * How money is taken for a product that collects payment.
 *
 * `authorise_capture` — Stripe PaymentIntent/Checkout manual capture.
 * `charge_refund` — charge immediately, refund if the request cannot be fulfilled.
 * `preview` — no payment provider call; local/review only.
 */
export type PaymentSettlement = "authorise_capture" | "charge_refund" | "preview";

/**
 * Availability of a product (can we sell it today?), distinct from bookingMode
 * (how the customer transacts).
 */
export type ProductAvailability =
  | "comingSoon"
  | "enquiryOnly"
  | "live"
  | "soldOut"
  | "seasonal";

/**
 * Booking lifecycle. `requested` is not `confirmed`.
 */
export type BookingLifecycleStatus =
  | "draft"
  | "payment_pending"
  | "requested"
  | "supplier_confirmation_pending"
  | "confirmed"
  | "supplier_declined"
  | "payment_failed"
  | "cancelled"
  | "refund_pending"
  | "refunded";

/**
 * Money movement, kept separate from supplier confirmation.
 * A paid request is still unconfirmed until the local partner accepts it.
 */
export type BookingPaymentStatus =
  | "unpaid"
  | "paid"
  | "failed"
  | "refund_pending"
  | "refunded";

export type DestinationCurrencyCode = "EUR" | "USD" | "GBP";

export type PricingModel =
  | "flat_per_guest"
  | "per_person"
  | "adult_child"
  | "private_vehicle"
  | "capacity_based";

export type BandPricingStatus = "priced" | "needs_confirmation" | "not_sold";

export type AgeBandId = "adult" | "child" | "infant";

export type AgeBand = {
  id: AgeBandId;
  label: string;
  /** Inclusive. Null until commercially approved — do not invent ages. */
  minAge: number | null;
  /** Inclusive. Null means no upper bound, or not yet approved. */
  maxAge: number | null;
  pricingStatus: BandPricingStatus;
};

export type GuestCounts = {
  adults: number;
  children: number;
  infants: number;
};

export type QuoteLine = {
  count: number;
  unitMajor: number | null;
  totalMajor: number;
  rateStatus: BandPricingStatus;
};

export type BookingQuote = {
  currency: DestinationCurrencyCode;
  amountMajor: number;
  amountCents: number;
  payingGuestCount: number;
  partySize: number;
  pricingNeedsConfirmation: boolean;
  breakdown: {
    adults: QuoteLine;
    children: QuoteLine;
    infants: QuoteLine;
  };
};

export type RequiredCustomerField = "name" | "email" | "phone" | "whatsapp";

/**
 * Per-guest identity fields required by some suppliers (e.g. monument admission).
 * Product-driven — never hard-code by destination.
 * Sensitive: passport numbers must not enter Stripe metadata, analytics, URLs,
 * public session APIs, customer emails, or application logs.
 */
export type RequiredPassengerField = "fullName" | "passportNumber" | "dateOfBirth" | "nationality";

export type BookingPassenger = {
  fullName: string;
  passportNumber: string;
  dateOfBirth: string;
  nationality: string;
};

export type BookableWindow = {
  start: string;
  end: string;
};

export type SupplierRoutingStatus = "preview_placeholder" | "production_ready";

export type SupplierRoute = {
  id: string;
  displayName: string;
  /**
   * Ops-only. Never shown to customers.
   * Product-configurable so destinations/suppliers can differ.
   * Null / preview_placeholder must not start live Checkout.
   */
  notificationEmail: string | null;
  routingStatus: SupplierRoutingStatus;
};

export type ProductPricing = {
  model: PricingModel;
  currency: DestinationCurrencyCode;
  /**
   * Selling price for `flat_per_guest`. Falls back to `adultAmount` when omitted.
   * Kept separate so age-band products can still use adult/child/infant rates.
   */
  pricePerGuest?: number;
  adultAmount: number;
  /** Null until commercially approved. Never invent a child rate. */
  childAmount: number | null;
  childPricingStatus: BandPricingStatus;
  infantAmount: number | null;
  infantPricingStatus: BandPricingStatus;
  pricingNeedsConfirmation: boolean;
};

export type ProductCapacity = {
  minGuests: number;
  /**
   * Maximum party size for an online booking request.
   * Distinct from supplierGroupSize and maxGuestsPerGuide.
   */
  maxGuestsPerBooking: number;
  maxGuestsPerBookingSource: "approved" | "preview_unapproved";
  /** Operational tour size — do not use as the online booking cap. */
  supplierGroupSize: number | null;
  maxGuestsPerGuide: number | null;
};

export type BookableProductConfig = {
  id: string;
  destinationId: string;
  slug: string;
  name: string;
  durationLabel: string;
  bookingMode: BookingMode;
  availability: ProductAvailability;
  bookingPath: string;
  receivedPath: string;
  confirmedPath: string;
  productPath: string;
  pricing: ProductPricing;
  ageBands: readonly AgeBand[];
  capacity: ProductCapacity;
  requiredCustomerFields: readonly RequiredCustomerField[];
  /**
   * When non-empty, the Details step collects these fields for every guest.
   * Empty / omitted = lead passenger contact only (Corfu default).
   */
  requiredPassengerFields?: readonly RequiredPassengerField[];
  /** When set, checkout rejects the booking unless minimumAgeConfirmed is true. */
  minimumAge?: number;
  supplier: SupplierRoute;
  paymentSettlement: PaymentSettlement;
  /**
   * Customer-facing checkout language. `direct` still uses the existing
   * charge-then-fulfil path: payment is taken, Wow A Tour places the supplier
   * booking, and a full refund follows if it cannot be provided.
   * Omitted means `request`.
   */
  customerCheckout?: "direct" | "request";
  /**
   * Replaces the shared 14-day direct-checkout sentence for this product only.
   * Omit it to keep that shared sentence.
   */
  customerCancellationParagraph?: string;
  /**
   * When true, checkout rejects any ship/date that is not a published call
   * with enough time for this product. Custom ships are not accepted.
   */
  requiresVerifiedDeparture?: boolean;
  /** Ops-only supplier product code. Never required in the UI. */
  supplierProductCode?: string;
  /**
   * Ops-only first step in the supplier email when this destination has no
   * hand-checked departure clock. Omitted products keep the generic steps.
   */
  fulfilmentInstruction?: string;
  /**
   * Approved customer cancellation policy. Required for live paid products so
   * the exact deadline can be stored and shown before payment.
   */
  cancellationPolicy?: CustomerCancellationPolicy;
  /**
   * Customer-facing meeting point for the confirmation email.
   * Operator names and supplier contacts stay in fulfilmentInstruction.
   */
  customerMeetingInstructions?: string;
  /**
   * Expected supplier cost in minor units for the whole booking party when the
   * cost is a known flat amount at checkout (for example Belfast £47/adult).
   * Prefer computing via `expectedSupplierCostCents(product, guests)` helpers
   * when age bands differ. Null/omitted means contribution stays pending.
   */
  expectedSupplierCostPerPayingGuestCents?: number;
  /**
   * Confidential. Checkout refuses a new reservation when a verified supplier
   * cost would exceed the retail price or leave the contribution below
   * `minimumContributionCents`. Never copy this onto a customer response.
   */
  costGuard?: {
    /** Contribution required after the card fee. Zero means the booking must not lose money. */
    minimumContributionCents: number;
    adultCostCents: number;
    childCostCents: number | null;
    /**
     * Overrides the currency default. Percentage is in basis points
     * (515 = 5.15%) and the fixed fee is in charge-currency minor units.
     */
    processingFee?: {
      percentageBps: number;
      fixedCents: number;
      source: string;
    };
    /**
     * Recorded approval to keep selling when the supplier's standard rate
     * would leave a negative contribution. A live cost above
     * `acceptedStandardRateCents` is not covered.
     */
    commercialOverride?: {
      approver: string;
      /** ISO date the approval was given, YYYY-MM-DD. */
      date: string;
      reason: string;
      acceptedStandardRateCents: number;
    };
    /** Server-only page used to refresh the chargeable price. */
    supplierPricePage?: string;
  };
  schedulePortSlug: string;
  pendingCommercialRules: readonly string[];
  /**
   * Ops-only supplier notes. Never shown in customer checkout or payment copy.
   * Use to record rules that are explicitly not part of current selling.
   */
  supplierReferenceNotes?: readonly string[];
};

export type DestinationBookingCore = {
  id: string;
  siteName: string;
  siteHostname: string;
  siteUrl: string;
  bookingEmail: string;
  originatingSite: string;
  originatingPort: string;
  /** Network format: `{prefix}-{stamp}`. Prefix is config, not ad-hoc logic. */
  bookingRefPrefix: string;
  sessionKeyPrefix: string;
  sessionKeyVersion: number;
  currencyCode: DestinationCurrencyCode;
  bookableWindow: BookableWindow;
  schedulePortSlug: string;
  customShipSlug: string;
  contactPath: string;
  termsPath: string;
  privacyPath: string;
};

export type BookingCustomer = {
  name: string;
  email: string;
  phone: string;
  /** Accessibility / operational notes only. Never payment data. */
  operationalNotes?: string;
};

export type BookingCruiseContext = {
  date: string;
  shipName: string;
  shipSlug: string;
  cruiseLine: string;
  isCustomShip: boolean;
  arrival?: string;
  departure?: string;
  scheduleMatched: boolean;
};

export type CreateBookingRequestInput = {
  productId: string;
  bookingSessionId: string;
  guests: GuestCounts;
  customer: BookingCustomer;
  cruise: BookingCruiseContext;
  confirmationAcknowledged: boolean;
  /** Required when the product sets minimumAge. True means every guest meets that age. */
  minimumAgeConfirmed?: boolean;
  clientDisplayedTotalCents?: number;
  /**
   * Present only when product.requiredPassengerFields is non-empty.
   * Never put these values in analytics payloads or Stripe metadata.
   */
  passengers?: BookingPassenger[];
};

export const BOOKING_ANALYTICS_EVENTS = [
  "product_view",
  "booking_started",
  "cruise_selected",
  "guests_selected",
  "details_completed",
  "checkout_started",
  "stripe_checkout_created",
  "booking_request_submitted",
  "payment_succeeded",
  "supplier_confirmed",
  "supplier_declined",
  "refund_initiated",
  "refund_completed",
  "seville_comparison_selected",
] as const;

export const PLANNER_ANALYTICS_EVENTS = [
  "planner_completed",
  "planner_product_recommended",
  "planner_product_clicked",
  "planner_booking_started",
] as const;

export type BookingAnalyticsEvent = (typeof BOOKING_ANALYTICS_EVENTS)[number];
export type PlannerAnalyticsEvent = (typeof PLANNER_ANALYTICS_EVENTS)[number];
export type W2AnalyticsEvent = BookingAnalyticsEvent | PlannerAnalyticsEvent;
