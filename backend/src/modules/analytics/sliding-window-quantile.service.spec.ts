import assert from 'node:assert/strict';
import test from 'node:test';
import { SlidingWindowQuantileService } from './sliding-window-quantile.service.ts';

test('SlidingWindowQuantileService evicts out-of-order expired entries and validates inputs', () => {
  assert.throws(() => new SlidingWindowQuantileService(0), /windowMs/);
  assert.throws(() => new SlidingWindowQuantileService(Number.NaN), /windowMs/);

  const estimator = new SlidingWindowQuantileService(1000);
  estimator.add(100, 2000);
  estimator.add(10, 1200); // out-of-order older timestamp
  assert.equal(estimator.quantile(0.5, 2200), 100); // 1200 <= 2200 - 1000 is evicted

  assert.throws(() => estimator.add(Number.NaN, 2200), /value/);
  assert.throws(() => estimator.add(50, Number.NaN), /nowMs/);
  assert.throws(() => estimator.quantile(-0.1, 2200), /q must be/);
  assert.throws(() => estimator.quantile(1.1, 2200), /q must be/);
  assert.throws(() => estimator.quantile(Number.NaN, 2200), /q must be/);
});
