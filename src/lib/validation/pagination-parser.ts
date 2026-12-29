import { NextResponse } from "next/server";

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export interface PaginationMetadata {
  page: number;
  limit: number;
  offset: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
}

export type PaginationParseResult =
  | { ok: true; page: number; limit: number; offset: number }
  | { ok: false; status: 400; error: string };

function parseStrictPositiveInt(
  raw: string | null | undefined,
  field: string,
  fallback: number,
): { ok: true; value: number } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw.trim() === "") {
    return { ok: true, value: fallback };
  }

  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return {
      ok: false,
      error: `Invalid "${field}" parameter: expected a positive integer`,
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return {
      ok: false,
      error: `Invalid "${field}" parameter: must be >= 1`,
    };
  }

  return { ok: true, value: parsed };
}

export function parsePaginationQuery(params: {
  page?: string | null;
  limit?: string | null;
  maxLimit?: number;
}): PaginationParseResult {
  const maxLimit = params.maxLimit ?? MAX_LIMIT;
  const pageRes = parseStrictPositiveInt(params.page, "page", DEFAULT_PAGE);
  if (!pageRes.ok) {
    return { ok: false, status: 400, error: pageRes.error };
  }

  const limitRes = parseStrictPositiveInt(
    params.limit,
    "limit",
    DEFAULT_LIMIT,
  );
  if (!limitRes.ok) {
    return { ok: false, status: 400, error: limitRes.error };
  }

  const page = pageRes.value;
  const limit = Math.min(limitRes.value, maxLimit);
  const offset = (page - 1) * limit;

  return { ok: true, page, limit, offset };
}

export function buildPaginationMetadata(
  page: number,
  limit: number,
  total: number,
): PaginationMetadata {
  const safeTotal = Math.max(0, total);
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / limit);
  return {
    page,
    limit,
    offset: (page - 1) * limit,
    total: safeTotal,
    totalPages,
    hasNextPage: page < totalPages,
  };
}

export function createPaginationErrorResponse(error: string): NextResponse {
  return NextResponse.json(
    {
      error,
      code: "INVALID_PAGINATION",
      status: 400,
    },
    { status: 400 },
  );
}
