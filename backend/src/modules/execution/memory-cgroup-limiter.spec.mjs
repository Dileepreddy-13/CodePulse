import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryCgroupLimiterService } from './memory-cgroup-limiter.service.ts';

describe('MemoryCgroupLimiterService (EXEC-SANDBOX-10)', () => {
  it('computes byte limits and rejects allocations exceeding host memory', () => {
    const lim = new MemoryCgroupLimiterService(1024);
    assert.strictEqual(lim.computeLimits(256).memoryBytes, 256 * 1024 * 1024);
    assert.strictEqual(lim.computeLimits(2048).allowed, false);
  });
});
