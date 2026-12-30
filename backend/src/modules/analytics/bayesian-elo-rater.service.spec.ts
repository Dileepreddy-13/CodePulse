import { BayesianEloRaterService } from './bayesian-elo-rater.service';

describe('BayesianEloRaterService', () => {
  let service: BayesianEloRaterService;

  beforeEach(() => {
    service = new BayesianEloRaterService();
  });

  it('rejects NaN ratings, invalid scoreA, and non-positive kFactor', () => {
    expect(() => service.expectedScore(Number.NaN, 1500)).toThrow();
    expect(() => service.updateRatings(1500, 1500, 2 as 1)).toThrow();
    expect(() => service.updateRatings(1500, 1500, 1, 0)).toThrow();
    expect(() => service.updateRatings(1500, 1500, 1, -16)).toThrow();
  });

  it('updates ratings symmetrically on draw', () => {
    expect(service.updateRatings(1500, 1500, 0.5)).toEqual({ nextA: 1500, nextB: 1500 });
  });
});
