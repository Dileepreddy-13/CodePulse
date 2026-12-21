import { describe, expect, it } from 'vitest';
import { resolveApiVersion } from './api-version';

describe('API version negotiation', () => {
  it('defaults to v1 when neither path nor header specifies a version', () => {
    const res = resolveApiVersion({ pathname: '/api/battles' });
    expect(res.ok).toBe(true);
    expect(res.version).toBe('v1');
    expect(res.statusCode).toBe(200);
    expect(res.headers['X-API-Version']).toBe('v1');
  });

  it('prefers URL path version over header version', () => {
    const res = resolveApiVersion({
      pathname: '/api/v2/leaderboards',
      headerVersion: 'v1',
    });
    expect(res.ok).toBe(true);
    expect(res.version).toBe('v2');
    expect(res.headers['X-API-Version']).toBe('v2');
  });

  it('returns 400 for unsupported API versions', () => {
    const res = resolveApiVersion({
      pathname: '/api/v99/users',
    });
    expect(res.ok).toBe(false);
    expect(res.statusCode).toBe(400);
    expect(res.error).toContain('Unsupported API version');
    expect(res.headers['X-API-Supported-Versions']).toContain('v1');
  });

  it('emits Deprecation and Sunset headers on deprecated versions', () => {
    const res = resolveApiVersion({
      headerVersion: '1',
      deprecatedVersions: {
        v1: {
          deprecatedAt: 'true',
          sunsetAt: 'Wed, 01 Jul 2027 00:00:00 GMT',
          successor: '/api/v2',
        },
      },
    });
    expect(res.ok).toBe(true);
    expect(res.version).toBe('v1');
    expect(res.headers.Deprecation).toBe('true');
    expect(res.headers.Sunset).toBe('Wed, 01 Jul 2027 00:00:00 GMT');
    expect(res.headers.Link).toBe('</api/v2>; rel="successor-version"');
  });
});
