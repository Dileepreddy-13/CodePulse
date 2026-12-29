import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ByteBudgetLruCacheService } from './byte-budget-lru-cache.service.ts';

describe('ByteBudgetLruCacheService (CACHE-SYS-10)', () => {
  it('evicts oldest entries to respect total byte budget', () => {
    const cache = new ByteBudgetLruCacheService(10);
    assert.strictEqual(cache.set('a', '12345'), true);
    assert.strictEqual(cache.set('b', '67890'), true);
    assert.strictEqual(cache.set('c', 'abcde'), true);
    assert.strictEqual(cache.get('a'), undefined);
    assert.strictEqual(cache.usedBytes(), 10);
  });
});
