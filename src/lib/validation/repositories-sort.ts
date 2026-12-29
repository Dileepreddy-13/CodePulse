import { NextResponse } from "next/server";

export const ALLOWED_REPOSITORY_SORT_FIELDS = [
  "stars",
  "updated",
  "name",
  "forks",
] as const;

export const ALLOWED_SORT_DIRECTIONS = ["asc", "desc"] as const;

export type RepositorySortField =
  (typeof ALLOWED_REPOSITORY_SORT_FIELDS)[number];
export type SortDirection = (typeof ALLOWED_SORT_DIRECTIONS)[number];

export type RepositorySortParseResult =
  | { ok: true; sortBy: RepositorySortField; direction: SortDirection }
  | { ok: false; status: 400; error: string };

export function parseRepositorySortParams(params: {
  sortBy?: string | null;
  direction?: string | null;
}): RepositorySortParseResult {
  const rawSort = params.sortBy?.trim().toLowerCase();
  const rawDir = params.direction?.trim().toLowerCase();

  let sortBy: RepositorySortField = "updated";
  if (rawSort && rawSort.length > 0) {
    if (
      !ALLOWED_REPOSITORY_SORT_FIELDS.includes(rawSort as RepositorySortField)
    ) {
      return {
        ok: false,
        status: 400,
        error: `Unsupported sort field "${params.sortBy}". Allowed: ${ALLOWED_REPOSITORY_SORT_FIELDS.join(", ")}`,
      };
    }
    sortBy = rawSort as RepositorySortField;
  }

  let direction: SortDirection = "desc";
  if (rawDir && rawDir.length > 0) {
    if (!ALLOWED_SORT_DIRECTIONS.includes(rawDir as SortDirection)) {
      return {
        ok: false,
        status: 400,
        error: `Unsupported sort direction "${params.direction}". Allowed: asc, desc`,
      };
    }
    direction = rawDir as SortDirection;
  }

  return { ok: true, sortBy, direction };
}

export function createRepositorySortErrorResponse(error: string): NextResponse {
  return NextResponse.json(
    {
      error,
      code: "INVALID_SORT_PARAMETER",
      status: 400,
    },
    { status: 400 },
  );
}
