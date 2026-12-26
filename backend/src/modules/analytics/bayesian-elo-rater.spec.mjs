import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BayesianEloRaterService } from './bayesian-elo-rater.service.ts';

describe('BayesianEloRaterService (ANALYTICS-ENG-04)', () => {
  it('awards larger rating gains for upsets than expected wins', () => {
    const elo = new BayesianEloRaterService();
    const upset = elo.updateRatings(1200, 1600, 1, 32);
    const expected = elo.updateRatings(1600, 1200, 1, 32);
    assert.ok(upset.nextA - 1200 > expected.nextA - 1600);
  });
});
