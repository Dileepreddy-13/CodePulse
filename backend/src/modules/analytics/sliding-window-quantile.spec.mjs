import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SlidingWindowQuantileService } from './sliding-window-quantile.service.ts';

describe('SlidingWindowQuantileService (ANALYTICS-ENG-01)', () => {
  it('evicts expired observations and computes window quantiles', () => {
    const svc = new SlidingWindowQuantileService(1000);
    svc.add(100, 100);
    svc.add(10, 800);
    svc.add(20, 900);
    assert.strictEqual(svc.quantile(0.5, 1100), 10);
    assert.strictEqual(svc.quantile(1.0, 1100), 20);
  });
});
