import assert from 'node:assert/strict';
import test from 'node:test';
import { CohortRetentionMatrixService } from './cohort-retention-matrix.service.ts';

test('CohortRetentionMatrixService validates identifiers and weekOffset', () => {
  const service = new CohortRetentionMatrixService();
  service.registerCohort('2026-W01', 'u1');
  service.registerCohort('2026-W01', 'u2');
  service.recordActivity('u1', 0);
  service.recordActivity('u1', 1);
  service.recordActivity('u2', 0);

  assert.equal(service.retentionRatePct('2026-W01', 0), 100);
  assert.equal(service.retentionRatePct('2026-W01', 1), 50);
  assert.equal(service.retentionRatePct('2026-W02', 0), 0);

  assert.throws(() => service.registerCohort('', 'u1'), /cohortKey/);
  assert.throws(() => service.registerCohort('2026-W01', '  '), /userId/);
  assert.throws(() => service.recordActivity('u1', -1), /weekOffset/);
  assert.throws(() => service.recordActivity('u1', 1.5), /weekOffset/);
  assert.throws(() => service.recordActivity('u1', Number.NaN), /weekOffset/);
  assert.throws(() => service.retentionRatePct('2026-W01', -1), /weekOffset/);
});
