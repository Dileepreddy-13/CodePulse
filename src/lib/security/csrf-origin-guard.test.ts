import { describe, expect, it } from 'vitest';
import { verifyOriginAndCsrf } from './csrf-origin-guard';

describe('Origin & CSRF Verification (#8529)', () => {
  const allowedOrigins = ['https://codepulse.dev'];

  it('allows safe methods without Origin or CSRF token', () => {
    expect(verifyOriginAndCsrf({ method: 'GET', allowedOrigins })).toEqual({ allowed: true });
  });

  it('allows mutating requests with trusted Origin and matching CSRF token', () => {
    expect(
      verifyOriginAndCsrf({
        method: 'POST',
        origin: 'https://codepulse.dev',
        allowedOrigins,
        csrfCookie: 'tok-abc-123',
        csrfHeader: 'tok-abc-123',
      }),
    ).toEqual({ allowed: true });
  });

  it('rejects spoofed Origins or mismatched/missing CSRF tokens', () => {
    expect(
      verifyOriginAndCsrf({
        method: 'DELETE',
        origin: 'https://evil.example',
        allowedOrigins,
        csrfCookie: 'tok-1',
        csrfHeader: 'tok-1',
      }).allowed,
    ).toBe(false);

    expect(
      verifyOriginAndCsrf({
        method: 'PATCH',
        origin: 'https://codepulse.dev',
        allowedOrigins,
        csrfCookie: 'tok-1',
        csrfHeader: 'tok-2',
      }).allowed,
    ).toBe(false);
  });
});
