import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GiniOwnershipSkewService } from './gini-ownership-skew.service.ts';

describe('GiniOwnershipSkewService (ANALYTICS-ENG-05)', () => {
  it('returns 0 for equal ownership and high value for skewed ownership', () => {
    const svc = new GiniOwnershipSkewService();
    assert.strictEqual(svc.computeGini([10, 10, 10, 10]), 0);
    assert.ok(svc.computeGini([0, 0, 0, 100]) >= 0.75);
  });
});
