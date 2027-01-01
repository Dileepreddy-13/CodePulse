import assert from 'node:assert/strict';
import test from 'node:test';
import { HyperloglogUvSketchService } from './hyperloglog-uv-sketch.service.ts';

test('HyperloglogUvSketchService validates precisionBits and item inputs', () => {
  assert.throws(() => new HyperloglogUvSketchService(3), /precisionBits/);
  assert.throws(() => new HyperloglogUvSketchService(17), /precisionBits/);
  assert.throws(() => new HyperloglogUvSketchService(6.5), /precisionBits/);
  assert.throws(() => new HyperloglogUvSketchService(Number.NaN), /precisionBits/);

  const sketch = new HyperloglogUvSketchService(6);
  assert.throws(() => sketch.add(''), /non-empty string/);
  assert.throws(() => sketch.add(null as unknown as string), /non-empty string/);

  for (let i = 0; i < 20; i++) {
    sketch.add(`user-${i}`);
  }
  const est = sketch.estimate();
  assert.equal(Number.isFinite(est) && est > 10 && est < 35, true);
});
