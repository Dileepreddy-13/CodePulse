/**
 * Origin & CSRF Verification for Mutating Cookie Routes (Issue #8529)
 */

import { timingSafeEqual } from 'node:crypto';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export interface CsrfCheckInput {
  method: string;
  origin?: string | null;
  allowedOrigins: ReadonlyArray<string>;
  csrfCookie?: string | null;
  csrfHeader?: string | null;
}

export interface CsrfCheckResult {
  allowed: boolean;
  reason?: string;
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Verifies that mutating cookie-authenticated requests either carry a matching
 * allowed `Origin` header and matching double-submit CSRF cookie/header token.
 */
export function verifyOriginAndCsrf(input: CsrfCheckInput): CsrfCheckResult {
  const method = input.method.trim().toUpperCase();
  if (!MUTATING_METHODS.has(method)) {
    return { allowed: true };
  }

  const origin = input.origin?.trim();
  const normalizedAllowed = input.allowedOrigins.map((o) => o.trim().replace(/\/$/, ''));
  if (!origin || !normalizedAllowed.includes(origin.replace(/\/$/, ''))) {
    return {
      allowed: false,
      reason: 'Missing or untrusted Origin header on mutating request',
    };
  }

  const cookieToken = input.csrfCookie?.trim();
  const headerToken = input.csrfHeader?.trim();
  if (!cookieToken || !headerToken || !constantTimeEquals(cookieToken, headerToken)) {
    return {
      allowed: false,
      reason: 'Missing or mismatched CSRF token',
    };
  }

  return { allowed: true };
}
