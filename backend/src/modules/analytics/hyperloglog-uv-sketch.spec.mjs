import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HyperloglogUvSketchService } from './hyperloglog-uv-sketch.service.ts';

describe('HyperloglogUvSketchService (ANALYTICS-ENG-08)', () => {
  it('estimates distinct count accurately while ignoring duplicates', () => {
    const hll = new HyperloglogUvSketchService(8);
    for (let i = 0; i < 200; i++) {
      hll.add(`user-${i}`);
      hll.add(`user-${i}`);
    }
    const est = hll.estimate();
    assert.ok(est > 140 && est < 260);
  });
});
