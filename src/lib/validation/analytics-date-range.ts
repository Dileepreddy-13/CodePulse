import { NextResponse } from "next/server";

export const MAX_ANALYTICS_RANGE_DAYS = 365;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

export type AnalyticsDateRangeResult =
  | {
      ok: true;
      startDate: Date;
      endDate: Date;
      days: number;
    }
  | {
      ok: false;
      status: 400;
      error: string;
    };

export function parseIsoDateStrict(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const dateOnlyMatch = ISO_DATE_ONLY_RE.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (
      parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() !== month - 1 ||
      parsed.getUTCDate() !== day
    ) {
      return null;
    }
    return parsed;
  }

  if (!ISO_DATETIME_RE.test(trimmed)) {
    return null;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function validateAnalyticsDateRange(
  startRaw: string | null | undefined,
  endRaw: string | null | undefined,
  maxDays = MAX_ANALYTICS_RANGE_DAYS,
): AnalyticsDateRangeResult {
  if (!startRaw || !endRaw) {
    return {
      ok: false,
      status: 400,
      error: "Both startDate and endDate query parameters are required",
    };
  }

  const startDate = parseIsoDateStrict(startRaw);
  if (!startDate) {
    return {
      ok: false,
      status: 400,
      error: "Invalid startDate; expected ISO-8601 date",
    };
  }

  const endDate = parseIsoDateStrict(endRaw);
  if (!endDate) {
    return {
      ok: false,
      status: 400,
      error: "Invalid endDate; expected ISO-8601 date",
    };
  }

  if (startDate.getTime() > endDate.getTime()) {
    return {
      ok: false,
      status: 400,
      error: "startDate must be less than or equal to endDate",
    };
  }

  const days = (endDate.getTime() - startDate.getTime()) / MS_PER_DAY;
  if (days > maxDays) {
    return {
      ok: false,
      status: 400,
      error: `Date range must not exceed ${maxDays} days`,
    };
  }

  return { ok: true, startDate, endDate, days };
}

export function createAnalyticsDateRangeErrorResponse(
  error: string,
): NextResponse {
  return NextResponse.json(
    {
      error,
      code: "INVALID_DATE_RANGE",
      status: 400,
    },
    { status: 400 },
  );
}
