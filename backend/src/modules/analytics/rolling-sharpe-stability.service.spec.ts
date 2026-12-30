import assert from 'node:assert/strict';
import test from 'node:test';
import { RollingSharpeStabilityService } from './rolling-sharpe-stability.service.ts';

test('RollingSharpeStabilityService returns finite index and validates samples', () => {
  const service = new RollingSharpeStabilityService();

  assert.equal(service.stabilityIndex([]), 0);
  assert.equal(service.stabilityIndex([5]), 0);
  assert.equal(service.stabilityIndex(null as unknown as number[]), 0);
  assert.equal(service.stabilityIndex([10, 10, 10]), 0);
  assert.equal(service.stabilityIndex([0, 0, 0]), 0);

  const index = service.stabilityIndex([10, 12, 14]);
  assert.equal(Number.isFinite(index), true);
  assert.equal(index, 7.3485);

  assert.throws(() => service.stabilityIndex([10, Number.NaN, 12]), /finite numbers/);
  assert.throws(() => service.stabilityIndex([10, Number.POSITIVE_INFINITY]), /finite numbers/);
});
