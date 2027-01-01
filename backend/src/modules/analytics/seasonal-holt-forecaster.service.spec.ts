import assert from 'node:assert/strict';
import test from 'node:test';
import { SeasonalHoltForecasterService } from './seasonal-holt-forecaster.service.ts';

test('SeasonalHoltForecasterService validates parameters, series, and horizonSteps', () => {
  assert.throws(() => new SeasonalHoltForecasterService(-0.1, 0.2), /alpha/);
  assert.throws(() => new SeasonalHoltForecasterService(1.1, 0.2), /alpha/);
  assert.throws(() => new SeasonalHoltForecasterService(0.4, Number.NaN), /beta/);

  const forecaster = new SeasonalHoltForecasterService(0.4, 0.2);
  assert.deepEqual(forecaster.forecast([], 2), []);
  assert.deepEqual(forecaster.forecast([10], 2), [10, 10]);

  const projected = forecaster.forecast([10, 12, 14, 16], 2);
  assert.equal(projected.length, 2);
  assert.equal(projected.every((v) => Number.isFinite(v)), true);

  assert.throws(() => forecaster.forecast([10, Number.NaN], 1), /finite numbers/);
  assert.throws(() => forecaster.forecast([10, 12], 0), /horizonSteps/);
  assert.throws(() => forecaster.forecast([10], -1), /horizonSteps/);
  assert.throws(() => forecaster.forecast([10, 12], 1.5), /horizonSteps/);
});
