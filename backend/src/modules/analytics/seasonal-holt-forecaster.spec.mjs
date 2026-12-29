import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SeasonalHoltForecasterService } from './seasonal-holt-forecaster.service.ts';

describe('SeasonalHoltForecasterService (ANALYTICS-ENG-07)', () => {
  it('captures linear upward trend across forecast horizon', () => {
    const fc = new SeasonalHoltForecasterService(0.5, 0.5);
    const pred = fc.forecast([10, 20, 30, 40, 50], 2);
    assert.strictEqual(pred.length, 2);
    assert.ok(pred[0] > 50 && pred[1] > pred[0]);
  });
});
