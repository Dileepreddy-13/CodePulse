import assert from 'node:assert/strict';
import test from 'node:test';
import { TopKHeavyHittersService } from './top-k-heavy-hitters.service.ts';

test('TopKHeavyHittersService validates k, keys, and breaks ties deterministically', () => {
  assert.throws(() => new TopKHeavyHittersService(0), /positive integer/);
  assert.throws(() => new TopKHeavyHittersService(1.5), /positive integer/);
  assert.throws(() => new TopKHeavyHittersService(Number.NaN), /positive integer/);

  const tracker = new TopKHeavyHittersService(3);
  assert.throws(() => tracker.observe(''), /non-empty string/);
  assert.throws(() => tracker.observe('   '), /non-empty string/);

  tracker.observe('beta');
  tracker.observe('alpha');
  tracker.observe('gamma');
  tracker.observe('gamma');
  assert.deepEqual(tracker.topKeys(), ['gamma', 'alpha', 'beta']);
});
