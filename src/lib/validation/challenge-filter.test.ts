import { describe, expect, it } from "vitest";
import {
  createChallengeFilterErrorResponse,
  filterChallenges,
  parseChallengeListFilters,
} from "./challenge-filter";

describe("challenge-filter", () => {
  it("parses difficulty case-insensitively and normalizes language tags", () => {
    const parsed = parseChallengeListFilters({
      difficulty: "  INTERMEDIATE ",
      languages: "TypeScript, Rust , typescript",
    });
    expect(parsed).toEqual({
      ok: true,
      difficulty: "intermediate",
      languages: ["typescript", "rust"],
    });
  });

  it("rejects unsupported difficulty values with 400", async () => {
    const invalid = parseChallengeListFilters({ difficulty: "godmode" });
    expect(invalid).toMatchObject({ ok: false, status: 400 });
    if (!invalid.ok) {
      const res = createChallengeFilterErrorResponse(invalid.error);
      expect(res.status).toBe(400);
    }
  });

  it("filters challenges case-insensitively by difficulty and language", () => {
    const items = [
      { id: "1", difficulty: "Beginner", languages: ["TypeScript", "Go"] },
      { id: "2", difficulty: "Intermediate", language: "Rust" },
      { id: "3", difficulty: "Advanced", languages: ["Python"] },
    ];

    expect(
      filterChallenges(items, {
        difficulty: "intermediate",
        languages: ["rust"],
      }).map((i) => i.id),
    ).toEqual(["2"]);
  });
});
