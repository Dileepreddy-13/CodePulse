import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SessionStitcherWindowService } from './session-stitcher-window.service.ts';

describe('SessionStitcherWindowService (ANALYTICS-ENG-15)', () => {
  it('splits event streams whenever inactivity exceeds maxGapMs', () => {
    const stitcher = new SessionStitcherWindowService(1000);
    const sessions = stitcher.stitchSessions([100, 500, 900, 2500, 3000]);
    assert.deepStrictEqual(sessions, [[100, 500, 900], [2500, 3000]]);
  });
});
