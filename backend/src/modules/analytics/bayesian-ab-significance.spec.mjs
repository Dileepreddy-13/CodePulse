import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BayesianAbSignificanceService } from './bayesian-ab-significance.service.ts';

describe('BayesianAbSignificanceService (ANALYTICS-ENG-10)', () => {
  it('distinguishes statistically significant lift from random noise', () => {
    const ab = new BayesianAbSignificanceService();
    const sig = ab.evaluate(1000, 100, 1000, 160);
    assert.strictEqual(sig.significantAt95, true);

    const flat = ab.evaluate(1000, 100, 1000, 103);
    assert.strictEqual(flat.significantAt95, false);
  });
});
