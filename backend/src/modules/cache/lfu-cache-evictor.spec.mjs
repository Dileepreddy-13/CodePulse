import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LfuCacheEvictorService } from './lfu-cache-evictor.service.ts';

describe('LfuCacheEvictorService (CACHE-SYS-01)', () => {
  it('evicts least frequently used entry on capacity overflow', () => {
    const cache = new LfuCacheEvictorService(2);
    cache.put('a', 1);
    cache.put('b', 2);
    cache.get('a');
    cache.put('c', 3); // 'b' has freq 1, 'a' has freq 2 -> evicts 'b'
    assert.strictEqual(cache.get('b'), undefined);
    assert.strictEqual(cache.get('a'), 1);
    assert.strictEqual(cache.get('c'), 3);
  });
});
