import assert from 'node:assert/strict';
import test from 'node:test';
import { SessionStitcherWindowService } from './session-stitcher-window.service.ts';

test('SessionStitcherWindowService validates maxGapMs and timestamps', () => {
  assert.throws(() => new SessionStitcherWindowService(-1), /maxGapMs/);
  assert.throws(() => new SessionStitcherWindowService(Number.NaN), /maxGapMs/);

  const service = new SessionStitcherWindowService(1000);
  assert.deepEqual(service.stitchSessions([]), []);
  assert.deepEqual(service.stitchSessions(null as unknown as number[]), []);
  assert.deepEqual(service.stitchSessions([3000, 1000, 1500, 3500]), [
    [1000, 1500],
    [3000, 3500],
  ]);

  assert.throws(() => service.stitchSessions([1000, Number.NaN]), /finite numbers/);
  assert.throws(() => service.stitchSessions([1000, Number.POSITIVE_INFINITY]), /finite numbers/);
});
