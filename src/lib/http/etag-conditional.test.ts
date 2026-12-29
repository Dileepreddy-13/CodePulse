import { describe, expect, it } from 'vitest';
import { buildConditionalGetResult, computeWeakEtag } from './etag-conditional';

describe('ETag Conditional GET (#8520)', () => {
  it('returns 200 with ETag on miss and 304 with empty body on matching If-None-Match', () => {
    const payload = [{ rank: 1, userId: 'u1', score: 1900 }];
    const etag = computeWeakEtag(payload);

    const first = buildConditionalGetResult(payload);
    expect(first.status).toBe(200);
    expect(first.etag).toBe(etag);
    expect(first.body).toEqual(payload);

    const cached = buildConditionalGetResult(payload, etag);
    expect(cached.status).toBe(304);
    expect(cached.body).toBeNull();
    expect(cached.headers.ETag).toBe(etag);
  });
});
