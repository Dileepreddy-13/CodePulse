import { describe, expect, it, vi } from 'vitest';
import { SingleflightTtlCache } from './singleflight-cache';

describe('SingleflightTtlCache (#8533)', () => {
  it('coalesces concurrent identical requests and caches result within TTL', async () => {
    const cache = new SingleflightTtlCache<string>();
    const loader = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
      return 'analytics-result';
    });

    const [a, b, c] = await Promise.all([
      cache.getOrLoad('dora:org1', loader, 5_000, 100),
      cache.getOrLoad('dora:org1', loader, 5_000, 100),
      cache.getOrLoad('dora:org1', loader, 5_000, 100),
    ]);

    expect([a, b, c]).toEqual(['analytics-result', 'analytics-result', 'analytics-result']);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(cache.getStats()).toEqual({ hits: 0, misses: 1, coalesced: 2 });

    const cached = await cache.getOrLoad('dora:org1', loader, 5_000, 1_000);
    expect(cached).toBe('analytics-result');
    expect(cache.getStats().hits).toBe(1);
  });
});
