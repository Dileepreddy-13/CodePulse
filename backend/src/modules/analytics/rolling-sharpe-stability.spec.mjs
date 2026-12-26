import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RollingSharpeStabilityService } from './rolling-sharpe-stability.service.ts';

describe('RollingSharpeStabilityService (ANALYTICS-ENG-17)', () => {
  it('rewards consistent sprint output with higher stability index', () => {
    const svc = new RollingSharpeStabilityService();
    const steady = svc.stabilityIndex([20, 21, 19, 20]);
    const erratic = svc.stabilityIndex([5, 35, 2, 38]);
    assert.ok(steady > erratic);
  });
});
