import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ReadThroughLoaderService } from './read-through-loader.service.ts';

describe('ReadThroughLoaderService (CACHE-SYS-12)', () => {
  it('serves subsequent reads from cache and tracks hit ratio', async () => {
    const cache = new ReadThroughLoaderService(1000);
    let loads = 0;
    const loader = async () => {
      loads += 1;
      return 'db-value';
    };
    assert.strictEqual(await cache.getOrLoad('k', loader, 100), 'db-value');
    assert.strictEqual(await cache.getOrLoad('k', loader, 500), 'db-value');
    assert.strictEqual(loads, 1);
    assert.strictEqual(cache.hitRatio(), 0.5);
  });
});
