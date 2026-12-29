import { describe, expect, it } from "vitest";
import {
  buildPaginationMetadata,
  createPaginationErrorResponse,
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  parsePaginationQuery,
} from "./pagination-parser";

describe("pagination-parser", () => {
  it("applies defaults and clamps limit to MAX_LIMIT", () => {
    expect(parsePaginationQuery({})).toEqual({
      ok: true,
      page: DEFAULT_PAGE,
      limit: DEFAULT_LIMIT,
      offset: 0,
    });

    expect(parsePaginationQuery({ page: "3", limit: "500" })).toEqual({
      ok: true,
      page: 3,
      limit: MAX_LIMIT,
      offset: 200,
    });
  });

  it("rejects negative or non-numeric values with HTTP 400", async () => {
    const neg = parsePaginationQuery({ page: "-1" });
    expect(neg).toMatchObject({ ok: false, status: 400 });
    if (!neg.ok) {
      expect(createPaginationErrorResponse(neg.error).status).toBe(400);
    }

    expect(parsePaginationQuery({ limit: "abc" })).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(parsePaginationQuery({ page: "0" })).toMatchObject({
      ok: false,
      status: 400,
    });
  });

  it("builds accurate pagination metadata", () => {
    expect(buildPaginationMetadata(2, 20, 45)).toEqual({
      page: 2,
      limit: 20,
      offset: 20,
      total: 45,
      totalPages: 3,
      hasNextPage: true,
    });
  });
});
