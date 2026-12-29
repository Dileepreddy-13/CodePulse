import { describe, expect, it, vi } from "vitest";
import { createBookmarkSafely } from "./bookmark-guard";

describe("bookmark-guard", () => {
  it("validates targetId and targetType with HTTP 400", async () => {
    const res = await createBookmarkSafely(
      { userId: "u1", targetId: "  ", targetType: "repository" },
      { exists: () => false, create: vi.fn() },
    );
    expect(res.status).toBe(400);

    const badType = await createBookmarkSafely(
      { userId: "u1", targetId: "repo-1", targetType: "unknown" },
      { exists: () => false, create: vi.fn() },
    );
    expect(badType.status).toBe(400);
  });

  it("creates bookmark with 201 and returns 409 on duplicate", async () => {
    const seen = new Set<string>();
    const store = {
      exists: (u: string, t: string, type: string) => seen.has(`${u}:${type}:${t}`),
      create: ({
        userId,
        targetId,
        targetType,
      }: {
        userId: string;
        targetId: string;
        targetType: "repository" | "challenge" | "bounty" | "developer" | "post";
      }) => {
        seen.add(`${userId}:${targetType}:${targetId}`);
        return {
          id: "bm-1",
          userId,
          targetId,
          targetType,
          createdAt: "2026-12-26T00:00:00.000Z",
        };
      },
    };

    const first = await createBookmarkSafely(
      { userId: "u1", targetId: "repo-1", targetType: "Repository" },
      store,
    );
    expect(first.status).toBe(201);

    const dup = await createBookmarkSafely(
      { userId: "u1", targetId: "repo-1", targetType: "repository" },
      store,
    );
    expect(dup.status).toBe(409);
    expect(await dup.json()).toMatchObject({
      code: "BOOKMARK_CONFLICT",
      status: 409,
    });
  });
});
