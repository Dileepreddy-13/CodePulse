import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EtagConditionalStoreService } from './etag-conditional-store.service.ts';

describe('EtagConditionalStoreService (CACHE-SYS-19)', () => {
  it('returns 304 when If-None-Match matches current ETag', () => {
    const store = new EtagConditionalStoreService();
    const etag = store.put('/api/stats', '{"ok":true}');
    assert.strictEqual(store.evaluateGet('/api/stats', etag).status, 304);
    assert.strictEqual(store.evaluateGet('/api/stats', '"stale"').status, 200);
  });
});
