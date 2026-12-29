import { describe, expect, it } from "vitest";
import {
  createLeaderboardTimeframeErrorResponse,
  parseLeaderboardTimeframe,
} from "./leaderboard-timeframe";

describe("leaderboard-timeframe", () => {
  it("defaults to weekly when omitted and normalizes valid timeframes", () => {
    expect(parseLeaderboardTimeframe()).toEqual({
      ok: true,
      timeframe: "weekly",
    });
    expect(parseLeaderboardTimeframe("  ALL_TIME ")).toEqual({
      ok: true,
      timeframe: "all_time",
    });
  });

  it("rejects unsupported timeframe values with HTTP 400", async () => {
    const res = parseLeaderboardTimeframe("yearly");
    expect(res).toMatchObject({ ok: false, status: 400 });
    if (!res.ok) {
      const httpRes = createLeaderboardTimeframeErrorResponse(res.error);
      expect(httpRes.status).toBe(400);
    }
  });
});
