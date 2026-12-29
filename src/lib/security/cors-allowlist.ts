/**
 * Explicit CORS Origin Allowlist for Authenticated API Routes (Issue #8492)
 */

export function parseAllowedCorsOrigins(rawEnv?: string): string[] {
  const raw = rawEnv ?? process.env.ALLOWED_CORS_ORIGINS ?? '';
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter((o) => o.length > 0 && o !== '*');
}

export function resolveAuthenticatedCorsHeaders(
  requestOrigin: string | null | undefined,
  allowedOrigins: ReadonlyArray<string> = parseAllowedCorsOrigins(),
): { allowed: boolean; headers: Record<string, string> } {
  const origin = requestOrigin?.trim().replace(/\/$/, '');
  if (!origin || !allowedOrigins.includes(origin)) {
    return { allowed: false, headers: { Vary: 'Origin' } };
  }
  return {
    allowed: true,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      Vary: 'Origin',
    },
  };
}
