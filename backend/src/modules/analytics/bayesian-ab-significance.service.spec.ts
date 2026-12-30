import { BayesianAbSignificanceService } from './bayesian-ab-significance.service';

describe('BayesianAbSignificanceService', () => {
  let service: BayesianAbSignificanceService;

  beforeEach(() => {
    service = new BayesianAbSignificanceService();
  });

  it('rejects conversions exceeding visitors and NaN/negative inputs', () => {
    expect(() => service.evaluate(100, 150, 100, 10)).toThrow('Conversions cannot exceed');
    expect(() => service.evaluate(100, Number.NaN, 100, 10)).toThrow();
    expect(() => service.evaluate(100, -1, 100, 10)).toThrow();
  });

  it('evaluates valid A/B conversions accurately', () => {
    const res = service.evaluate(1000, 100, 1000, 150);
    expect(res.significantAt95).toBe(true);
    expect(Number.isFinite(res.zScore)).toBe(true);
  });
});
