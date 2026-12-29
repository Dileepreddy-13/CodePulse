/**
 * Supabase SSR Secure Cookie Options Builder (Issue #8481)
 */

export interface AuthCookieOptions {
  httpOnly: true;
  sameSite: 'lax';
  secure: boolean;
  path: '/';
  maxAge?: number;
}

export function buildSupabaseAuthCookieOptions(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  maxAge?: number,
): AuthCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: nodeEnv === 'production',
    path: '/',
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
}
