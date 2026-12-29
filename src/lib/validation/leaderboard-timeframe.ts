import { NextResponse } from "next/server";

export const ALLOWED_LEADERBOARD_TIMEFRAMES = [
  "daily",
  "weekly",
  "monthly",
  "all_time",
] as const;

export type LeaderboardTimeframe =
  (typeof ALLOWED_LEADERBOARD_TIMEFRAMES)[number];

export type LeaderboardTimeframeResult =
  | { ok: true; timeframe: LeaderboardTimeframe }
  | { ok: false; status: 400; error: string };

export function parseLeaderboardTimeframe(
  rawTimeframe?: string | null,
): LeaderboardTimeframeResult {
  if (!rawTimeframe || rawTimeframe.trim().length === 0) {
    return { ok: true, timeframe: "weekly" };
  }

  const normalized = rawTimeframe.trim().toLowerCase();
  if (
    !ALLOWED_LEADERBOARD_TIMEFRAMES.includes(normalized as LeaderboardTimeframe)
  ) {
    return {
      ok: false,
      status: 400,
      error: `Unsupported timeframe "${rawTimeframe}". Allowed: ${ALLOWED_LEADERBOARD_TIMEFRAMES.join(", ")}`,
    };
  }

  return { ok: true, timeframe: normalized as LeaderboardTimeframe };
}

export function createLeaderboardTimeframeErrorResponse(
  error: string,
): NextResponse {
  return NextResponse.json(
    {
      error,
      code: "INVALID_TIMEFRAME",
      status: 400,
    },
    { status: 400 },
  );
}
