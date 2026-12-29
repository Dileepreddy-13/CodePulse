import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TtlJitterSweeperService } from './ttl-jitter-sweeper.service.ts';

describe('TtlJitterSweeperService (CACHE-SYS-09)', () => {
  it('spreads TTLs symmetrically within configured jitter bounds', () => {
    const sweeper = new TtlJitterSweeperService(0.1);
    assert.strictEqual(sweeper.computeJitteredTtlMs(1000, 0), 900);
    assert.strictEqual(sweeper.computeJitteredTtlMs(1000, 0.5), 1000);
    assert.strictEqual(sweeper.computeJitteredTtlMs(1000, 1), 1100);
  });
});
