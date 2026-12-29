import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ForkBombPidsGuardService } from './fork-bomb-pids-guard.service.ts';

describe('ForkBombPidsGuardService (EXEC-SANDBOX-14)', () => {
  it('detects process counts exceeding configured pids.max ceiling', () => {
    const guard = new ForkBombPidsGuardService(32);
    assert.strictEqual(guard.isWithinPidBudget(16), true);
    assert.strictEqual(guard.isWithinPidBudget(33), false);
  });
});
