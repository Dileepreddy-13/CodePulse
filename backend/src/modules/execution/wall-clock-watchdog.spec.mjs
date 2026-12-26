import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WallClockWatchdogService } from './wall-clock-watchdog.service.ts';

describe('WallClockWatchdogService (EXEC-SANDBOX-12)', () => {
  it('flags expired execution once elapsed wall time reaches threshold', () => {
    const wd = new WallClockWatchdogService(2000);
    assert.strictEqual(wd.evaluate(1000, 2500).expired, false);
    assert.strictEqual(wd.evaluate(1000, 3000).expired, true);
  });
});
