import { describe, expect, it } from "vitest";
import {
  createAnalyticsDateRangeErrorResponse,
  validateAnalyticsDateRange,
} from "./analytics-date-range";

describe("analytics-date-range", () => {
  it("accepts valid ISO-8601 date ranges within 365 days", () => {
    const res = validateAnalyticsDateRange("2026-01-01", "2026-12-31");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.days).toBe(364);
    }

    const dtRes = validateAnalyticsDateRange(
      "2026-01-01T00:00:00Z",
      "2026-02-01T00:00:00Z",
    );
    expect(dtRes.ok).toBe(true);
  });

  it("rejects malformed, overflow, reversed, or >365 day ranges with 400", async () => {
    expect(validateAnalyticsDateRange("not-a-date", "2026-01-10")).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(validateAnalyticsDateRange("2026-02-30", "2026-03-01")).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(validateAnalyticsDateRange("2026-05-10", "2026-05-01")).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(validateAnalyticsDateRange("2025-01-01", "2026-01-05")).toMatchObject({
      ok: false,
      status: 400,
    });

    const errRes = createAnalyticsDateRangeErrorResponse("Invalid date range");
    expect(errRes.status).toBe(400);
    expect(await errRes.json()).toMatchObject({
      error: "Invalid date range",
      code: "INVALID_DATE_RANGE",
      status: 400,
    });
  });
});
