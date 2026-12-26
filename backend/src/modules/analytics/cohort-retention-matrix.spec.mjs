import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CohortRetentionMatrixService } from './cohort-retention-matrix.service.ts';

describe('CohortRetentionMatrixService (ANALYTICS-ENG-02)', () => {
  it('computes accurate cohort retention percentages by week offset', () => {
    const svc = new CohortRetentionMatrixService();
    svc.registerCohort('2026-W50', 'u1');
    svc.registerCohort('2026-W50', 'u2');
    svc.recordActivity('u1', 1);
    svc.recordActivity('u2', 1);
    svc.recordActivity('u1', 2);
    assert.strictEqual(svc.retentionRatePct('2026-W50', 1), 100);
    assert.strictEqual(svc.retentionRatePct('2026-W50', 2), 50);
  });
});
