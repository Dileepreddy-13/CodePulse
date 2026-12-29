import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PearsonMetricCorrelatorService } from './pearson-metric-correlator.service.ts';

describe('PearsonMetricCorrelatorService (ANALYTICS-ENG-06)', () => {
  it('detects perfect positive and negative linear correlations', () => {
    const corr = new PearsonMetricCorrelatorService();
    assert.strictEqual(corr.correlate([1, 2, 3, 4], [2, 4, 6, 8]), 1);
    assert.strictEqual(corr.correlate([1, 2, 3, 4], [8, 6, 4, 2]), -1);
  });
});
