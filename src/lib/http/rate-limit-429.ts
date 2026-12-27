/**
 * HTTP 429 Rate-Limit Response Header Builder (Issue #8480)
 */

export function buildRateLimitExceededResponse(
  limit: number,
  retryAfterSeconds: number,
) {
  const safeRetryAfter = Math.max(1, Math.ceil(retryAfterSeconds));
  return {
    status: 429 as const,
    headers: {
      'Retry-After': String(safeRetryAfter),
      'X-RateLimit-Limit': String(Math.max(1, Math.floor(limit))),
      'X-RateLimit-Remaining': '0',
    },
    body: {
      error: 'Too Many Requests',
      retryAfterSeconds: safeRetryAfter,
    },
  };
}
