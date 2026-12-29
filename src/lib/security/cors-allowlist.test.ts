import { describe, expect, it } from 'vitest';
import {
  parseAllowedCorsOrigins,
  resolveAuthenticatedCorsHeaders,
} from './cors-allowlist';

describe('Authenticated CORS Allowlist (#8492)', () => {
  it('allows listed origins and rejects unlisted origins without wildcard *', () => {
    const allowed = parseAllowedCorsOrigins('https://app.codepulse.dev, * , http://localhost:3000/');
    expect(allowed).toEqual(['https://app.codepulse.dev', 'http://localhost:3000']);

    const ok = resolveAuthenticatedCorsHeaders('https://app.codepulse.dev', allowed);
    expect(ok.allowed).toBe(true);
    expect(ok.headers['Access-Control-Allow-Origin']).toBe('https://app.codepulse.dev');

    const bad = resolveAuthenticatedCorsHeaders('https://evil.example', allowed);
    expect(bad.allowed).toBe(false);
    expect(bad.headers['Access-Control-Allow-Origin']).toBeUndefined();
  });
});
