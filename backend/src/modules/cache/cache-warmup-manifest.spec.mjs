import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CacheWarmupManifestService } from './cache-warmup-manifest.service.ts';

describe('CacheWarmupManifestService (CACHE-SYS-17)', () => {
  it('orders warmup batches from highest to lowest traffic keys', () => {
    const planner = new CacheWarmupManifestService();
    const batches = planner.planBatches(
      [
        { key: 'cold', hitsPerMin: 2 },
        { key: 'hot', hitsPerMin: 500 },
        { key: 'warm', hitsPerMin: 50 },
      ],
      2,
    );
    assert.deepStrictEqual(batches, [['hot', 'warm'], ['cold']]);
  });
});
