import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ZombiePidReaperService } from './zombie-pid-reaper.service.ts';

describe('ZombiePidReaperService (EXEC-SANDBOX-20)', () => {
  it('identifies only un-exited PIDs past their deadline', () => {
    const reaper = new ZombiePidReaperService();
    reaper.register(101, 'j1', 1000);
    reaper.register(102, 'j2', 1000);
    reaper.register(103, 'j3', 5000);
    reaper.markExited(101);
    assert.deepStrictEqual(reaper.findExpiredPids(2000), [102]);
  });
});
