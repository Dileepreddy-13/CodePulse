import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BurndownVelocityTrackerService } from './burndown-velocity-tracker.service.ts';

describe('BurndownVelocityTrackerService (ANALYTICS-ENG-11)', () => {
  it('projects remaining days from observed sprint burn velocity', () => {
    const tracker = new BurndownVelocityTrackerService();
    assert.strictEqual(tracker.projectCompletionDays(100, [10, 15, 15]), 5);
    assert.strictEqual(tracker.projectCompletionDays(50, [25, 25]), 0);
    assert.strictEqual(tracker.projectCompletionDays(50, [0, 0]), null);
  });
});
