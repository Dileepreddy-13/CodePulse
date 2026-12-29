import { describe, expect, it } from 'vitest';
import { buildRateLimitExceededResponse } from './rate-limit-429';

describe('buildRateLimitExceededResponse (#8480)', () => {
  it('returns HTTP 429 with Retry-After, X-RateLimit-Limit, and X-RateLimit-Remaining: 0', () => {
    const res = buildRateLimitExceededResponse(60, 12.2);
    expect(res.status).toBe(429);
    expect(res.headers).toEqual({
      'Retry-After': '13',
      'X-RateLimit-Limit': '60',
      'X-RateLimit-Remaining': '0',
    });
  });
});
