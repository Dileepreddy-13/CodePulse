import { describe, expect, it } from "vitest";
import {
  createRepositorySortErrorResponse,
  parseRepositorySortParams,
} from "./repositories-sort";

describe("repositories-sort", () => {
  it("defaults to updated desc when parameters are omitted", () => {
    expect(parseRepositorySortParams({})).toEqual({
      ok: true,
      sortBy: "updated",
      direction: "desc",
    });
  });

  it("accepts allowlisted sort fields and directions case-insensitively", () => {
    expect(
      parseRepositorySortParams({ sortBy: " STARS ", direction: "ASC" }),
    ).toEqual({
      ok: true,
      sortBy: "stars",
      direction: "asc",
    });
  });

  it("rejects unknown sort fields or invalid directions with HTTP 400", async () => {
    const badSort = parseRepositorySortParams({ sortBy: "DROP TABLE" });
    expect(badSort).toMatchObject({ ok: false, status: 400 });
    if (!badSort.ok) {
      const res = createRepositorySortErrorResponse(badSort.error);
      expect(res.status).toBe(400);
    }

    expect(
      parseRepositorySortParams({ sortBy: "forks", direction: "sideways" }),
    ).toMatchObject({ ok: false, status: 400 });
  });
});
