import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TagInvalidationIndexService } from './tag-invalidation-index.service.ts';

describe('TagInvalidationIndexService (CACHE-SYS-06)', () => {
  it('invalidates all cache keys associated with a mutated domain tag', () => {
    const cache = new TagInvalidationIndexService();
    cache.set('repo:1:stats', { stars: 10 }, ['repo:1', 'org:acme']);
    cache.set('repo:2:stats', { stars: 20 }, ['repo:2', 'org:acme']);
    assert.strictEqual(cache.invalidateTag('repo:1'), 1);
    assert.strictEqual(cache.get('repo:1:stats'), undefined);
    assert.deepStrictEqual(cache.get('repo:2:stats'), { stars: 20 });
  });
});
