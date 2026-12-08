/**
 * Customer cancellation deadlines for direct bookings.
 *
 * Destinations declare an approved policy on the product. This module turns
 * that policy plus the sailing's reference clock into a permanent deadline
 * (UTC instant + local wall clock) that checkout, emails and the back office
 * all share. Daylight saving is handled by IANA time zones via Intl.
 */

export type CancellationReferenceKind = "ship_arrival" | "ship_departure" | "excursion_start" | "service_date_start";

export type CustomerCancellationPolicy =
  | {
      kind: "hours_before_reference";
      hours: number;
      reference: Exclude<CancellationReferenceKind, "service_date_start">;
      timeZone: string;
      customerParagraph: string;
      supplierBufferNote?: string;
    }
  | {
      kind: "days_before_service_date";
      /** Free cancellation while strictly more than this many days remain. */
      days: number;
      timeZone: string;
      customerParagraph: string;
    }
  | {
      kind: "none";
      timeZone: string;
      customerParagraph: string;
    };

export type CancellationCruiseInput = {
  date: string;
  shipName: string;
  shipSlug: string;
  arrival?: string | null;
  departure?: string | null;
};

export type CancellationDeadline = {
  policy: CustomerCancellationPolicy;
  /** ISO-8601 UTC instant. Null when the policy has no free-cancel window or the clock is unknown. */
  deadlineAt: string | null;
  /** Local wall clock `YYYY-MM-DDTHH:MM` in the policy time zone. */
  deadlineLocal: string | null;
  timeZone: string;
  referenceKind: CancellationReferenceKind | null;
  referenceLocal: string | null;
  customerParagraph: string;
  displayLabel: string | null;
  unresolvedReason: "missing_reference_time" | "no_free_cancellation" | null;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

export type ReferenceClockResolver = (
  cruise: CancellationCruiseInput,
  reference: Exclude<CancellationReferenceKind, "service_date_start">,
) => string | null;

function assertTimeZone(timeZone: string): void {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone }).format(new Date());
  } catch {
    throw new Error(`Unknown IANA time zone: ${timeZone}`);
  }
}

function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
    hour: "2-digit",
  }).formatToParts(instant);
  const raw = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = /([+-])(\d{1,2})(?::?(\d{2}))?/.exec(raw);
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0));
}

/** Interpret a local `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` wall clock in `timeZone` as UTC. */
export function localWallTimeToUtc(local: string, timeZone: string): Date {
  assertTimeZone(timeZone);
  const normalized = local.includes("T") ? local : `${local}T00:00`;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(normalized);
  if (!match) throw new Error(`Invalid local wall time: ${local}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  let utc = Date.UTC(year, month - 1, day, hour, minute);
  // Two-pass offset correction handles DST transition edges.
  utc = Date.UTC(year, month - 1, day, hour, minute) - zoneOffsetMinutes(new Date(utc), timeZone) * 60_000;
  utc = Date.UTC(year, month - 1, day, hour, minute) - zoneOffsetMinutes(new Date(utc), timeZone) * 60_000;
  return new Date(utc);
}

export function formatLocalWallTime(instant: Date, timeZone: string): string {
  assertTimeZone(timeZone);
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const parts = Object.fromEntries(fmt.formatToParts(instant).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function addCalendarDays(date: string, days: number): string {
  if (!DATE.test(date)) throw new Error(`Invalid calendar date: ${date}`);
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

function humanLocalDeadline(deadlineLocal: string, timeZone: string): string {
  const instant = localWallTimeToUtc(deadlineLocal, timeZone);
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  });
  return fmt.format(instant);
}

export function defaultReferenceClock(cruise: CancellationCruiseInput, reference: Exclude<CancellationReferenceKind, "service_date_start">): string | null {
  if (reference === "ship_arrival") {
    const clock = cruise.arrival?.trim() ?? "";
    return CLOCK.test(clock) ? `${cruise.date}T${clock}` : null;
  }
  if (reference === "ship_departure") {
    const clock = cruise.departure?.trim() ?? "";
    return CLOCK.test(clock) ? `${cruise.date}T${clock}` : null;
  }
  return null;
}

export function computeCancellationDeadline(input: {
  policy: CustomerCancellationPolicy;
  cruise: CancellationCruiseInput;
  resolveReference?: ReferenceClockResolver;
}): CancellationDeadline {
  const { policy, cruise } = input;
  const resolve = input.resolveReference ?? defaultReferenceClock;

  if (policy.kind === "none") {
    return {
      policy,
      deadlineAt: null,
      deadlineLocal: null,
      timeZone: policy.timeZone,
      referenceKind: null,
      referenceLocal: null,
      customerParagraph: policy.customerParagraph,
      displayLabel: null,
      unresolvedReason: "no_free_cancellation",
    };
  }

  if (policy.kind === "days_before_service_date") {
    if (!DATE.test(cruise.date)) {
      return {
        policy,
        deadlineAt: null,
        deadlineLocal: null,
        timeZone: policy.timeZone,
        referenceKind: "service_date_start",
        referenceLocal: null,
        customerParagraph: policy.customerParagraph,
        displayLabel: null,
        unresolvedReason: "missing_reference_time",
      };
    }
    // Non-refundable beginning on the Nth day before the service date → free until that local midnight.
    const deadlineDay = addCalendarDays(cruise.date, -policy.days);
    const deadlineLocal = `${deadlineDay}T00:00`;
    const deadlineAt = localWallTimeToUtc(deadlineLocal, policy.timeZone).toISOString();
    return {
      policy,
      deadlineAt,
      deadlineLocal,
      timeZone: policy.timeZone,
      referenceKind: "service_date_start",
      referenceLocal: `${cruise.date}T00:00`,
      customerParagraph: policy.customerParagraph,
      displayLabel: `Free cancellation until ${humanLocalDeadline(deadlineLocal, policy.timeZone)}`,
      unresolvedReason: null,
    };
  }

  const referenceLocal = resolve(cruise, policy.reference);
  if (!referenceLocal) {
    return {
      policy,
      deadlineAt: null,
      deadlineLocal: null,
      timeZone: policy.timeZone,
      referenceKind: policy.reference,
      referenceLocal: null,
      customerParagraph: policy.customerParagraph,
      displayLabel: null,
      unresolvedReason: "missing_reference_time",
    };
  }
  const referenceUtc = localWallTimeToUtc(referenceLocal, policy.timeZone);
  const deadlineUtc = new Date(referenceUtc.getTime() - policy.hours * 60 * 60 * 1000);
  const deadlineLocal = formatLocalWallTime(deadlineUtc, policy.timeZone);
  return {
    policy,
    deadlineAt: deadlineUtc.toISOString(),
    deadlineLocal,
    timeZone: policy.timeZone,
    referenceKind: policy.reference,
    referenceLocal,
    customerParagraph: policy.customerParagraph,
    displayLabel: `Free cancellation until ${humanLocalDeadline(deadlineLocal, policy.timeZone)}`,
    unresolvedReason: null,
  };
}

/** True when a cancellation or free reschedule is still inside the stored window. */
export function isBeforeCancellationDeadline(deadlineAt: string | null | undefined, now = new Date()): boolean {
  if (!deadlineAt) return false;
  return now.getTime() < Date.parse(deadlineAt);
}

export function cancellationBoundaryForReschedule(input: {
  policy: CustomerCancellationPolicy;
  previous: CancellationDeadline;
  nextCruise: CancellationCruiseInput;
  resolveReference?: ReferenceClockResolver;
  now?: Date;
}): {
  stillInsidePreviousWindow: boolean;
  next: CancellationDeadline;
} {
  const now = input.now ?? new Date();
  return {
    stillInsidePreviousWindow: isBeforeCancellationDeadline(input.previous.deadlineAt, now),
    next: computeCancellationDeadline({
      policy: input.policy,
      cruise: input.nextCruise,
      resolveReference: input.resolveReference,
    }),
  };
}

export function serializeCancellationPolicy(policy: CustomerCancellationPolicy): string {
  return JSON.stringify(policy);
}

export function parseCancellationPolicy(raw: string | null | undefined): CustomerCancellationPolicy | null {
  if (!raw?.trim()) return null;
  try {
    return JSON.parse(raw) as CustomerCancellationPolicy;
  } catch {
    return null;
  }
}
