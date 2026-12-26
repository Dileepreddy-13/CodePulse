import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SingleflightCacheCoalescerService } from './singleflight-cache-coalescer.service.ts';

describe('SingleflightCacheCoalescerService (CACHE-SYS-04)', () => {
  it('executes loader once for concurrent callers requesting the same key', async () => {
    const sf = new SingleflightCacheCoalescerService();
    const results = await Promise.all([
      sf.do('hot-key', async () => 'val-42'),
      sf.do('hot-key', async () => 'val-42'),
      sf.do('hot-key', async () => 'val-42'),
    ]);
    assert.deepStrictEqual(results, ['val-42', 'val-42', 'val-42']);
    assert.strictEqual(sf.loaderExecutions, 1);
  });
});
