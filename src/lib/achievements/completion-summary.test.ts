import { describe, expect, it } from "vitest";
import {
  buildAchievementCompletionSummary,
  createAchievementsCompletionResponse,
} from "./completion-summary";

describe("achievement completion-summary", () => {
  it("computes unlocked, locked, counts, and percentage accurately", async () => {
    const summary = buildAchievementCompletionSummary([
      { id: "a1", title: "First PR", unlocked: true, unlockedAt: "2026-01-01" },
      { id: "a2", title: "100 Commits", unlocked: false },
      { id: "a3", title: "Bug Hunter", unlocked: true, unlockedAt: "2026-01-02" },
    ]);

    expect(summary.unlockedCount).toBe(2);
    expect(summary.totalCount).toBe(3);
    expect(summary.percentage).toBe(66.67);
    expect(summary.unlocked.map((a) => a.id)).toEqual(["a1", "a3"]);
    expect(summary.locked.map((a) => a.id)).toEqual(["a2"]);

    const res = createAchievementsCompletionResponse([
      { id: "a1", title: "First PR", unlocked: true },
    ]);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      unlockedCount: 1,
      totalCount: 1,
      percentage: 100,
    });
  });

  it("handles empty achievement lists cleanly without NaN", () => {
    const empty = buildAchievementCompletionSummary([]);
    expect(empty).toEqual({
      unlocked: [],
      locked: [],
      unlockedCount: 0,
      totalCount: 0,
      percentage: 0,
    });
  });
});
