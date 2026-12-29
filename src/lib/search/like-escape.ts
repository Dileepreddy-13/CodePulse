/**
 * SQL ILIKE Wildcard Escaping Helper for Search Queries (Issue #8469)
 */

export function escapeSqlLikePattern(rawQuery: string): string {
  return (rawQuery ?? '').replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function buildSafeContainsLikePattern(rawQuery: string): string {
  return `%${escapeSqlLikePattern(rawQuery.trim())}%`;
}
