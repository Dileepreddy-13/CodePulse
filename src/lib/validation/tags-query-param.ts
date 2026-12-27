/**
 * Reusable Comma-Separated Tags Query Parser (Issue #8490)
 */

export const MAX_QUERY_TAGS = 10;

export class TooManyTagsError extends Error {
  public readonly statusCode = 400;
  constructor(count: number, max = MAX_QUERY_TAGS) {
    super(`Too many tags (${count}). Maximum allowed is ${max}.`);
    this.name = 'TooManyTagsError';
  }
}

export function parseTagsQueryParam(
  raw: string | null | undefined,
  maxTags: number = MAX_QUERY_TAGS,
): string[] {
  if (!raw || !raw.trim()) return [];
  const unique = Array.from(
    new Set(
      raw
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
  if (unique.length > maxTags) {
    throw new TooManyTagsError(unique.length, maxTags);
  }
  return unique;
}
