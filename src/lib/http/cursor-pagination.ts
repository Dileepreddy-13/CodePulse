/**
 * Opaque Cursor-Based Pagination for Activity Feed APIs (Issue #8518)
 */

export interface CursorPayload {
  sortKey: string;
  id: string;
}

export interface PaginatedCursorResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeCursor(raw?: string | null): CursorPayload | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw.trim(), 'base64url').toString('utf8'));
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.sortKey === 'string' &&
      typeof parsed.id === 'string' &&
      parsed.id.length > 0
    ) {
      return { sortKey: parsed.sortKey, id: parsed.id };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Slices a deterministically ordered array (descending by `sortKey`, then `id`)
 * using an opaque base64url cursor to avoid skipped or duplicate items.
 */
export function paginateByCursor<T extends { id: string; sortKey: string }>(
  records: T[],
  options: { cursor?: string | null; limit?: number } = {},
): PaginatedCursorResult<T> {
  const safeLimit = Math.max(1, Math.min(100, Math.floor(options.limit ?? 20)));
  const ordered = [...records].sort(
    (a, b) => b.sortKey.localeCompare(a.sortKey) || b.id.localeCompare(a.id),
  );

  const decoded = decodeCursor(options.cursor);
  const filtered = decoded
    ? ordered.filter((r) => {
        const cmp = r.sortKey.localeCompare(decoded.sortKey);
        if (cmp < 0) return true;
        if (cmp === 0) return r.id.localeCompare(decoded.id) < 0;
        return false;
      })
    : ordered;

  const hasMore = filtered.length > safeLimit;
  const items = filtered.slice(0, safeLimit);
  const last = items[items.length - 1];
  const nextCursor =
    hasMore && last ? encodeCursor({ sortKey: last.sortKey, id: last.id }) : null;

  return {
    items,
    nextCursor,
    hasMore,
  };
}
