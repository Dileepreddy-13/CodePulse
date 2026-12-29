import { describe, expect, it } from "vitest";
import {
  createGuildSlugErrorResponse,
  normalizeGuildSlug,
  validateGuildSlugCreation,
} from "./guild-slug";

describe("guild-slug", () => {
  it("normalizes whitespace and casing to lowercase kebab-case", () => {
    expect(normalizeGuildSlug("  Rust   Systems  ")).toBe("rust-systems");
  });

  it("rejects invalid characters and reserved words with 400", async () => {
    expect(
      await validateGuildSlugCreation("bad_slug!", () => false),
    ).toMatchObject({ ok: false, status: 400 });

    expect(
      await validateGuildSlugCreation("admin", () => false),
    ).toMatchObject({ ok: false, status: 400 });
  });

  it("returns 409 when slug already exists and ok otherwise", async () => {
    const conflict = await validateGuildSlugCreation(
      "Core Devs",
      (slug) => slug === "core-devs",
    );
    expect(conflict).toMatchObject({ ok: false, status: 409 });
    if (!conflict.ok) {
      const res = createGuildSlugErrorResponse(conflict);
      expect(res.status).toBe(409);
    }

    expect(
      await validateGuildSlugCreation("Open Source Lab", () => false),
    ).toEqual({ ok: true, slug: "open-source-lab" });
  });
});
