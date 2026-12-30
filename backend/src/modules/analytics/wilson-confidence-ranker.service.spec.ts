import { WilsonConfidenceRankerService } from './wilson-confidence-ranker.service';

describe('WilsonConfidenceRankerService', () => {
  let service: WilsonConfidenceRankerService;

  beforeEach(() => {
    service = new WilsonConfidenceRankerService();
  });

  it('rejects positives > total, negative positives, and non-finite inputs', () => {
    expect(() => service.lowerBound(15, 10)).toThrow('between 0 and total');
    expect(() => service.lowerBound(-1, 10)).toThrow('between 0 and total');
    expect(() => service.lowerBound(Number.NaN, 10)).toThrow();
    expect(() => service.lowerBound(5, 10, 0)).toThrow();
  });

  it('computes finite lower bound in [0, 1]', () => {
    const score = service.lowerBound(80, 100);
    expect(score).toBeGreaterThan(0.7);
    expect(score).toBeLessThan(0.9);
  });
});
