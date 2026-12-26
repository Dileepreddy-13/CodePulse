import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DeterministicRngSeederService } from './deterministic-rng-seeder.service.ts';

describe('DeterministicRngSeederService (EXEC-SANDBOX-08)', () => {
  it('produces identical sequences for identical seeds', () => {
    const a = new DeterministicRngSeederService(12345);
    const b = new DeterministicRngSeederService(12345);
    const seqA = [a.nextInt(0, 100), a.nextInt(0, 100), a.nextInt(0, 100)];
    const seqB = [b.nextInt(0, 100), b.nextInt(0, 100), b.nextInt(0, 100)];
    assert.deepStrictEqual(seqA, seqB);
  });
});
