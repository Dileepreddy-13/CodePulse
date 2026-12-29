import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WilsonConfidenceRankerService } from './wilson-confidence-ranker.service.ts';

describe('WilsonConfidenceRankerService (ANALYTICS-ENG-19)', () => {
  it('ranks 95/100 above 1/1 due to statistical confidence', () => {
    const ranker = new WilsonConfidenceRankerService();
    assert.ok(ranker.lowerBound(95, 100) > ranker.lowerBound(1, 1));
  });
});
