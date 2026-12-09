import { findBarcelonaTourDeparture } from "../destinations/barcelona-departure-keys";
import { belfastCausewayStart } from "../destinations/belfast-departure-keys";
import { findVerifiedSupplierDeparture } from "../destinations/cadiz-departures";
import type { BookableProductConfig, BookingCruiseContext, DestinationBookingCore, GuestCounts } from "./types";
import { CUSTOMER_EMAIL } from "./copy";
import {
  firstNameFromFullName,
  formatHumanBookingDate,
  type BookingSummaryRow,
  type CustomerEmailShellInput,
  type EmailStatusTone,
  type OpsEmailShellInput,
} from "./email-shell";
import { partySize, usesFlatGuestPricing } from "./pricing";

export type RequestReceiptContent = {
  subject: string;
  customerHeading: string;
  bodyLines: string[];
  shell: CustomerEmailShellInput;
};

export type OperationalRequestEmail = {
  subject: string;
  body: string;
  shell: OpsEmailShellInput;
};

function opsDestinationName(destinationId: string): string {
  if (destinationId === "cadiz") return "Cadiz";
  if (destinationId === "palma") return "Palma";
  if (destinationId === "laspalmas") return "Las Palmas";
  if (destinationId === "kirkwall") return "Kirkwall";
  if (destinationId === "gibraltar") return "Gibraltar";
  if (destinationId === "dubrovnik") return "Dubrovnik";
  if (destinationId === "belfast") return "Belfast";
  if (destinationId === "antigua") return "Antigua";
  if (destinationId === "ambercove") return "Amber Cove";
  if (destinationId === "athens") return "Athens";
  return "Malaga";
}

function directCancellationSentence(
  product: BookableProductConfig,
  deadline?: { label?: string | null; paragraph?: string | null } | null,
): string {
  const paragraph =
    deadline?.paragraph?.trim() ||
    product.cancellationPolicy?.customerParagraph ||
    product.customerCancellationParagraph ||
    "You can cancel for a full refund more than 14 days before the excursion. If we cannot provide it, your payment is refunded in full.";
  if (deadline?.label?.trim()) return `${deadline.label.trim()}. ${paragraph}`;
  return paragraph;
}

function excursionClock(productId: string, cruise: BookingCruiseContext): string | null {
  if (productId === "giants-causeway-from-belfast-cruise-port") {
    const start = belfastCausewayStart(cruise.date, cruise.shipName, cruise.shipSlug);
    return start ? `${start} Belfast time` : null;
  }
  if (
    productId === "city-highlights" ||
    productId === "gaudi-highlights" ||
    productId === "full-day-barcelona-tours" ||
    productId === "food-and-tapas"
  ) {
    const barcelona = findBarcelonaTourDeparture(productId, cruise.date, cruise.shipName, cruise.shipSlug);
    return barcelona ? `${barcelona.departureTime} local time` : null;
  }
  const found = findVerifiedSupplierDeparture(cruise.date, cruise.shipName, cruise.shipSlug);
  return found ? `${found.departureTime} local time` : null;
}

export function guestCommunicationLines(product: BookableProductConfig, guests: GuestCounts): string[] {
  if (usesFlatGuestPricing(product)) {
    const n = partySize(guests);
    return [`Guests: ${n}`];
  }
  return [
    `Adults: ${guests.adults}`,
    `Children: ${guests.children}`,
    `Infants: ${guests.infants}`,
  ];
}

export function guestCountLabel(product: BookableProductConfig, guests: GuestCounts): string {
  if (usesFlatGuestPricing(product)) {
    const n = partySize(guests);
    return n === 1 ? "1 guest" : `${n} guests`;
  }
  const parts = [
    guests.adults ? `${guests.adults} adult${guests.adults === 1 ? "" : "s"}` : null,
    guests.children ? `${guests.children} child${guests.children === 1 ? "" : "ren"}` : null,
    guests.infants ? `${guests.infants} infant${guests.infants === 1 ? "" : "s"}` : null,
  ].filter(Boolean);
  return parts.join(", ") || "0 guests";
}

function customerBrand(brand: CustomerEmailShellInput["brand"]): CustomerEmailShellInput["brand"] {
  return brand;
}

function destinationBrandFromCore(core: Pick<DestinationBookingCore, "siteName" | "siteUrl" | "bookingEmail" | "contactPath">): CustomerEmailShellInput["brand"] {
  return {
    siteName: core.siteName,
    siteUrl: core.siteUrl,
    bookingEmail: core.bookingEmail,
    contactPath: core.contactPath,
  };
}

export { destinationBrandFromCore };

export type CancellationDeadlineEmailFacts = {
  label?: string | null;
  paragraph?: string | null;
  local?: string | null;
  timeZone?: string | null;
};

function baseSummaryRows(input: {
  reference: string;
  productId: string;
  productName: string;
  durationLabel?: string;
  cruise: BookingCruiseContext;
  guestsLabel: string;
  amountLabel?: string;
  cancellationDeadline?: CancellationDeadlineEmailFacts | null;
}): BookingSummaryRow[] {
  const rows: BookingSummaryRow[] = [
    { label: "Booking reference", value: input.reference },
    { label: "Excursion", value: input.productName },
  ];
  if (input.durationLabel) {
    rows.push({ label: "Duration", value: input.durationLabel });
  }
  rows.push(
    { label: "Cruise date", value: formatHumanBookingDate(input.cruise.date) },
    { label: "Cruise ship", value: input.cruise.shipName },
    { label: "Guests", value: input.guestsLabel },
  );
  const clock = excursionClock(input.productId, input.cruise);
  const departure = clock ? { label: "Departure", value: clock } : null;
  if (departure) {
    const guestRow = rows.findIndex((row) => row.label === "Guests");
    rows.splice(guestRow === -1 ? rows.length : guestRow, 0, departure);
  }
  if (input.amountLabel) {
    rows.push({ label: "Amount paid", value: input.amountLabel });
  }
  if (input.cancellationDeadline?.label) {
    rows.push({
      label: "Free cancellation until",
      value: input.cancellationDeadline.label.replace(/^Free cancellation until\s+/i, ""),
    });
  } else if (input.cancellationDeadline?.local && input.cancellationDeadline.timeZone) {
    rows.push({
      label: "Free cancellation until",
      value: `${input.cancellationDeadline.local.replace("T", " ")} (${input.cancellationDeadline.timeZone})`,
    });
  }
  return rows;
}

export function requestedCustomerEmail(input: {
  reference: string;
  product: BookableProductConfig;
  cruise: BookingCruiseContext;
  guests: GuestCounts;
  amountLabel: string;
  customerName?: string;
  brand: CustomerEmailShellInput["brand"];
  cancellationDeadline?: CancellationDeadlineEmailFacts | null;
}): RequestReceiptContent {
  const firstName = firstNameFromFullName(input.customerName ?? "");
  const guestsLabel = guestCountLabel(input.product, input.guests);
  const direct = input.product.customerCheckout === "direct";
  const cancelText = directCancellationSentence(input.product, input.cancellationDeadline);
  const shell: CustomerEmailShellInput = {
    brand: customerBrand(input.brand),
    preheader: direct
      ? "Payment received — we're placing your booking with our local partner."
      : "Payment received — we're confirming your places with our local partner.",
    eyebrow: input.brand.siteName,
    headline: direct ? "We've received your excursion booking" : "We've received your excursion request",
    statusLabel: direct ? "Payment received · Booking received" : "Payment received · Awaiting confirmation",
    statusTone: "awaiting",
    introParagraphs: direct
      ? [
          `Thanks ${firstName}. We've received your booking and payment.`,
          `We're placing it with our local partner and will email you when it is confirmed. ${cancelText}`,
        ]
      : [
          `Thanks ${firstName}. We've received your request and payment.`,
          "We're now confirming your places with our local partner. We'll email you again as soon as your excursion is confirmed.",
        ],
    summaryRows: baseSummaryRows({
      reference: input.reference,
      productId: input.product.id,
      productName: input.product.name,
      durationLabel: input.product.durationLabel,
      cruise: input.cruise,
      guestsLabel,
      amountLabel: input.amountLabel,
      cancellationDeadline: input.cancellationDeadline,
    }),
    infoPanel: direct
      ? {
          title: "Your booking",
          paragraphs: [
            "Your payment has been received and we're placing the booking with our local partner.",
            cancelText,
            ...(input.product.customerMeetingInstructions
              ? [input.product.customerMeetingInstructions]
              : []),
          ],
        }
      : {
          title: "Your booking status",
          paragraphs: [
            "This excursion is not confirmed just yet.",
            "Your payment has been received and we're checking availability with our local partner. If we cannot confirm your places, your payment will be refunded in full to your original payment method.",
          ],
        },
  };

  return {
    subject:
      input.product.destinationId === "cadiz"
        ? direct
          ? "We've received your Cádiz shore excursion booking"
          : CUSTOMER_EMAIL.requestedSubject
        : `We've received your ${input.product.name} reservation`,
    customerHeading: shell.headline,
    bodyLines: [
      shell.introParagraphs[0],
      shell.introParagraphs[1],
      ...shell.summaryRows.map((row) => `${row.label}: ${row.value}`),
      shell.infoPanel?.paragraphs.join(" ") ?? "",
    ],
    shell,
  };
}

/**
 * Internal Wow A Tour operations email.
 * Routed to product.supplier.notificationEmail — never hardcoded in UI.
 */
export function supplierRequestEmail(input: {
  reference: string;
  product: BookableProductConfig;
  cruise: BookingCruiseContext;
  guests: GuestCounts;
  customer?: { name: string; email: string; phone: string };
  amountLabel?: string;
  operationalNotes?: string;
  reviewUrl?: string;
  /** Count only — never pass passport numbers into email builders. */
  passengerDetailsCount?: number;
  cancellationDeadline?: CancellationDeadlineEmailFacts | null;
}): OperationalRequestEmail {
  const guestsLabel = guestCountLabel(input.product, input.guests);
  const summaryRows: BookingSummaryRow[] = [
    { label: "Reference", value: input.reference },
    { label: "Excursion", value: input.product.name },
    { label: "Date", value: formatHumanBookingDate(input.cruise.date) },
    { label: "Ship", value: input.cruise.shipName },
    { label: "Guests", value: guestsLabel },
  ];
  const verifiedDeparture = findVerifiedSupplierDeparture(
    input.cruise.date,
    input.cruise.shipName,
    input.cruise.shipSlug,
  );
  const clock = excursionClock(input.product.id, input.cruise);
  if (clock) {
    summaryRows.splice(4, 0, { label: "Departure", value: clock });
  }

  if (input.product.supplierProductCode) {
    const code =
      input.product.destinationId === "cadiz"
        ? `SEG ${input.product.supplierProductCode}`
        : input.product.supplierProductCode;
    summaryRows.push({ label: "Supplier product", value: code });
  }

  if (input.customer) {
    summaryRows.push(
      { label: "Customer", value: input.customer.name },
      { label: "Email", value: input.customer.email },
      { label: "Mobile / WhatsApp", value: input.customer.phone || "Not supplied" },
    );
  }

  if (input.amountLabel) {
    summaryRows.push({ label: "Payment", value: `${input.amountLabel} paid` });
  }

  if ((input.passengerDetailsCount ?? 0) > 0) {
    summaryRows.push({
      label: "Passenger details required",
      value: `${input.passengerDetailsCount} guest${input.passengerDetailsCount === 1 ? "" : "s"} — available securely in Review booking (not emailed).`,
    });
  }

  if (input.operationalNotes?.trim()) {
    summaryRows.push({ label: "Customer notes", value: input.operationalNotes.trim() });
  }

  if (input.cancellationDeadline?.label) {
    summaryRows.push({
      label: "Customer cancellation deadline",
      value: input.cancellationDeadline.label.replace(/^Free cancellation until\s+/i, ""),
    });
  } else if (input.cancellationDeadline?.local && input.cancellationDeadline.timeZone) {
    summaryRows.push({
      label: "Customer cancellation deadline",
      value: `${input.cancellationDeadline.local.replace("T", " ")} (${input.cancellationDeadline.timeZone})`,
    });
  } else if (input.product.cancellationPolicy?.kind === "hours_before_reference") {
    summaryRows.push({
      label: "Customer cancellation deadline",
      value: `${input.product.cancellationPolicy.hours} hours before ${input.product.cancellationPolicy.reference.replace(/_/g, " ")} (${input.product.cancellationPolicy.timeZone})`,
    });
  }

  const bufferNote =
    input.product.cancellationPolicy && "supplierBufferNote" in input.product.cancellationPolicy
      ? input.product.cancellationPolicy.supplierBufferNote
      : null;

  const shell: OpsEmailShellInput = {
    destinationLabel: `${opsDestinationName(input.product.destinationId)} — new booking request`,
    headline: "New booking request",
    statusLabel: "Paid · Supplier confirmation required",
    summaryRows,
    actionSteps: verifiedDeparture
      ? [
          `Book ${verifiedDeparture.supplier} ${verifiedDeparture.supplierProductCode} for ${input.cruise.shipName} on ${formatHumanBookingDate(input.cruise.date)}, departing ${verifiedDeparture.departureTime} local time.`,
          `Supplier availability was manually verified by ${verifiedDeparture.verifiedBy}.`,
          ...(bufferNote ? [bufferNote] : []),
          "Confirm the booking once it is placed with the supplier.",
          "Decline and refund if it cannot be provided.",
        ]
      : input.product.fulfilmentInstruction
        ? [
            input.product.fulfilmentInstruction,
            ...(bufferNote ? [bufferNote] : []),
            "Confirm the booking once it is placed with the supplier.",
            "Decline and refund if it cannot be provided.",
          ]
        : [
            "Check availability with the local supplier.",
            ...(bufferNote ? [bufferNote] : []),
            "Confirm the booking if available.",
            "Decline and refund if unavailable.",
          ],
    reviewUrl: input.reviewUrl,
  };

  const bodyLines = [
    shell.destinationLabel,
    shell.headline,
    shell.statusLabel,
    "",
    ...summaryRows.flatMap((row) => [row.label, row.value, ""]),
    "ACTION REQUIRED",
    ...shell.actionSteps.map((step, index) => `${index + 1}. ${step}`),
  ];
  if (input.reviewUrl) {
    bodyLines.push("", "Review booking:", input.reviewUrl);
  }

  return {
    subject: `ACTION REQUIRED — ${opsDestinationName(input.product.destinationId)} booking request — ${input.reference}`,
    body: bodyLines.join("\n").trim(),
    shell,
  };
}

export function confirmedCustomerEmail(input: {
  reference: string;
  product: BookableProductConfig;
  cruise: BookingCruiseContext;
  guests: GuestCounts;
  amountLabel: string;
  customerName?: string;
  meetingInstructions?: string | null;
  brand: CustomerEmailShellInput["brand"];
  cancellationDeadline?: CancellationDeadlineEmailFacts | null;
}): RequestReceiptContent {
  const firstName = firstNameFromFullName(input.customerName ?? "");
  const guestsLabel = guestCountLabel(input.product, input.guests);
  const meetingCopy = input.meetingInstructions?.trim()
    ? input.meetingInstructions.trim()
    : input.product.customerMeetingInstructions?.trim()
      ? input.product.customerMeetingInstructions.trim()
      : "We'll send your meeting and joining information separately before your excursion.";
  const cancelText = directCancellationSentence(input.product, input.cancellationDeadline);

  const shell: CustomerEmailShellInput = {
    brand: customerBrand(input.brand),
    preheader:
      input.product.destinationId === "cadiz"
        ? "Your Seville shore excursion places are confirmed."
        : `Your ${input.product.name} places are confirmed.`,
    eyebrow: input.brand.siteName,
    headline:
      input.product.destinationId === "cadiz"
        ? "Your Seville shore excursion is confirmed"
        : `Your ${input.product.name} is confirmed`,
    statusLabel: "Confirmed",
    statusTone: "confirmed",
    introParagraphs: [`Great news, ${firstName} — your places are confirmed.`],
    summaryRows: baseSummaryRows({
      reference: input.reference,
      productId: input.product.id,
      productName: input.product.name,
      durationLabel: input.product.durationLabel,
      cruise: input.cruise,
      guestsLabel,
      amountLabel: input.amountLabel,
      cancellationDeadline: input.cancellationDeadline,
    }),
    closingParagraphs: [
      meetingCopy,
      cancelText,
      "If your cruise schedule changes, reply to this email with your booking reference and we'll help.",
    ],
  };

  return {
    subject:
      input.product.destinationId === "cadiz"
        ? CUSTOMER_EMAIL.confirmedSubject
        : `Your ${input.product.name} is confirmed`,
    customerHeading: shell.headline,
    bodyLines: [
      shell.introParagraphs[0],
      ...shell.summaryRows.map((row) => `${row.label}: ${row.value}`),
      meetingCopy,
      cancelText,
    ],
    shell,
  };
}

export function declinedCustomerEmail(input: {
  reference: string;
  product: BookableProductConfig;
  cruise: BookingCruiseContext;
  guests: GuestCounts;
  amountLabel: string;
  customerName?: string;
  refundState?: "refunded" | "refund_pending";
  brand: CustomerEmailShellInput["brand"];
}): RequestReceiptContent {
  const guestsLabel = guestCountLabel(input.product, input.guests);
  const refunded = input.refundState !== "refund_pending";
  const statusLabel = refunded ? "Refunded" : "Refund initiated";
  const statusTone: EmailStatusTone = "declined";
  const refundLine = refunded
    ? `We've refunded ${input.amountLabel} in full to your original payment method.`
    : `We've initiated a full refund of ${input.amountLabel} to your original payment method.`;

  const shell: CustomerEmailShellInput = {
    brand: customerBrand(input.brand),
    preheader:
      input.product.destinationId === "cadiz"
        ? "An update on your Seville shore excursion request."
        : `An update on your ${input.product.name} reservation.`,
    eyebrow: input.brand.siteName,
    headline: "We're sorry — we couldn't confirm your excursion",
    statusLabel,
    statusTone,
    introParagraphs: [
      "We're sorry — our local partner could not confirm the excursion for your date.",
      refundLine,
      "Your bank or card provider may take a few working days to show the refund on your statement.",
    ],
    summaryRows: [
      { label: "Booking reference", value: input.reference },
      { label: "Excursion", value: input.product.name },
      { label: "Cruise date", value: formatHumanBookingDate(input.cruise.date) },
      { label: "Cruise ship", value: input.cruise.shipName },
      { label: "Guests", value: guestsLabel },
      { label: "Refund amount", value: input.amountLabel },
    ],
    closingParagraphs: [
      "We're sorry we couldn't make this one work.",
      `If you'd like help finding an alternative, reply to this email or contact us at ${input.brand.bookingEmail}.`,
    ],
  };

  return {
    subject:
      input.product.destinationId === "cadiz"
        ? CUSTOMER_EMAIL.declinedSubject
        : `Update on your ${input.product.name} reservation`,
    customerHeading: shell.headline,
    bodyLines: [
      shell.introParagraphs.join(" "),
      ...shell.summaryRows.map((row) => `${row.label}: ${row.value}`),
    ],
    shell,
  };
}

export function refundInitiatedCustomerEmail(
  reference: string,
  product: BookableProductConfig,
  cruise: BookingCruiseContext,
  guests: GuestCounts,
  amountLabel: string,
  brand: CustomerEmailShellInput["brand"],
): RequestReceiptContent {
  return declinedCustomerEmail({
    reference,
    product,
    cruise,
    guests,
    amountLabel,
    refundState: "refund_pending",
    brand,
  });
}
