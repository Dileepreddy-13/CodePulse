import { describe, expect, it } from 'vitest';
import { buildSupabaseAuthCookieOptions } from './ssr-cookie-flags';

describe('buildSupabaseAuthCookieOptions (#8481)', () => {
  it('sets HttpOnly, SameSite=lax, and Secure=true in production', () => {
    expect(buildSupabaseAuthCookieOptions('production', 3600)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      maxAge: 3600,
    });
    expect(buildSupabaseAuthCookieOptions('development').secure).toBe(false);
  });
});
