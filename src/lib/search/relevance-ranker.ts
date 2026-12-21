export interface SearchableItem {
  id: string;
  title: string;
  tags?: string[];
  description?: string;
}

export interface RankedSearchResult<T extends SearchableItem> {
  item: T;
  score: number;
}

export interface PaginatedSearchResponse<T extends SearchableItem> {
  results: RankedSearchResult<T>[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const WEIGHTS = {
  titleExact: 100,
  titlePrefix: 70,
  titleContains: 45,
  tagExact: 30,
  tagContains: 15,
  descriptionContains: 10,
} as const;

export function scoreSearchRelevance(
  item: SearchableItem,
  rawQuery: string,
): number {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return 0;

  const title = (item.title ?? '').trim().toLowerCase();
  const description = (item.description ?? '').trim().toLowerCase();
  const tags = (item.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);

  let score = 0;

  if (title === query) {
    score += WEIGHTS.titleExact;
  } else if (title.startsWith(query)) {
    score += WEIGHTS.titlePrefix;
  } else if (title.includes(query)) {
    score += WEIGHTS.titleContains;
  }

  for (const tag of tags) {
    if (tag === query) {
      score += WEIGHTS.tagExact;
      break;
    }
    if (tag.includes(query)) {
      score += WEIGHTS.tagContains;
      break;
    }
  }

  if (description.includes(query)) {
    score += WEIGHTS.descriptionContains;
  }

  return score;
}

/**
 * Ranks searchable items by weighted relevance (exact title > prefix title >
 * partial title > exact tag > partial tag > description) with deterministic
 * tie-breaking by `id`, then paginates consistently.
 */
export function rankAndPaginateSearch<T extends SearchableItem>(
  items: T[],
  query: string,
  options?: { page?: number; limit?: number },
): PaginatedSearchResponse<T> {
  const safePage = Math.max(1, Math.floor(options?.page ?? 1));
  const safeLimit = Math.max(1, Math.min(100, Math.floor(options?.limit ?? 10)));
  const trimmed = query.trim();

  const ranked = trimmed
    ? items
        .map((item) => ({ item, score: scoreSearchRelevance(item, trimmed) }))
        .filter((entry) => entry.score > 0)
        .sort(
          (a, b) =>
            b.score - a.score || a.item.id.localeCompare(b.item.id),
        )
    : items
        .map((item) => ({ item, score: 0 }))
        .sort((a, b) => a.item.id.localeCompare(b.item.id));

  const total = ranked.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const start = (safePage - 1) * safeLimit;
  const results = ranked.slice(start, start + safeLimit);

  return {
    results,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages,
  };
}
