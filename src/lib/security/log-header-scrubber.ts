/**
 * Error Log Sensitive Header & Credential Scrubber (Issue #8495)
 */

const SENSITIVE_KEYS = new Set([
  'password',
  'authorization',
  'cookie',
  'set-cookie',
  'token',
  'access_token',
  'refresh_token',
]);

export function scrubErrorLogDiagnostics(
  input: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEYS.has(k.trim().toLowerCase())) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = scrubErrorLogDiagnostics(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}
