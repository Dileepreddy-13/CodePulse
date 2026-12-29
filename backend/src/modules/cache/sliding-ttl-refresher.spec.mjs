import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SlidingTtlRefresherService } from './sliding-ttl-refresher.service.ts';

describe('SlidingTtlRefresherService (CACHE-SYS-20)', () => {
  it('extends TTL on active reads and expires after full idle duration', () => {
    const cache = new SlidingTtlRefresherService(1000);
    cache.set('sess', 'user-1', 100);
    assert.strictEqual(cache.touchAndGet('sess', 900), 'user-1'); // extended to 1900
    assert.strictEqual(cache.touchAndGet('sess', 1500), 'user-1'); // extended to 2500
    assert.strictEqual(cache.touchAndGet('sess', 2600), undefined);
  });
});
