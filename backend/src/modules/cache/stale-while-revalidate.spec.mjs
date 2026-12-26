import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StaleWhileRevalidateService } from './stale-while-revalidate.service.ts';

describe('StaleWhileRevalidateService (CACHE-SYS-07)', () => {
  it('transitions from FRESH to STALE_REVALIDATE to EXPIRED cleanly', () => {
    const swr = new StaleWhileRevalidateService();
    swr.set('feed', [1, 2], 1000, 2000, 100);
    assert.strictEqual(swr.getWithPolicy('feed', 500).status, 'FRESH');
    assert.strictEqual(swr.getWithPolicy('feed', 1500).status, 'STALE_REVALIDATE');
    assert.strictEqual(swr.getWithPolicy('feed', 3200).status, 'EXPIRED');
  });
});
