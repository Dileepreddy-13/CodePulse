/**
 * Mutating JSON Content-Type HTTP 415 Guard (Issue #8472)
 */

const JSON_MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH']);

export function requireJsonContentType(
  method: string,
  contentTypeHeader: string | null | undefined,
): { allowed: boolean; statusCode: 200 | 415; error?: string } {
  if (!JSON_MUTATING_METHODS.has(method.trim().toUpperCase())) {
    return { allowed: true, statusCode: 200 };
  }

  const mediaType = (contentTypeHeader ?? '').split(';')[0]?.trim().toLowerCase();
  if (mediaType !== 'application/json') {
    return {
      allowed: false,
      statusCode: 415,
      error: 'Unsupported Media Type: expected application/json',
    };
  }
  return { allowed: true, statusCode: 200 };
}
