import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NegativeLookupCacheService } from './negative-lookup-cache.service.ts';

describe('NegativeLookupCacheService (CACHE-SYS-05)', () => {
  it('suppresses repeated misses until negative TTL expires', () => {
    const neg = new NegativeLookupCacheService(1000);
    neg.markMissing('ghost-user', 100);
    assert.strictEqual(neg.isKnownMissing('ghost-user', 500), true);
    assert.strictEqual(neg.isKnownMissing('ghost-user', 1200), false);
  });
});
