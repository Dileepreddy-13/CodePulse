import { PearsonMetricCorrelatorService } from './pearson-metric-correlator.service';

describe('PearsonMetricCorrelatorService', () => {
  let service: PearsonMetricCorrelatorService;

  beforeEach(() => {
    service = new PearsonMetricCorrelatorService();
  });

  it('handles nullish arrays safely and rejects non-finite values', () => {
    expect(service.correlate(null as unknown as number[], [1, 2])).toBe(0);
    expect(() => service.correlate([1, Number.NaN], [1, 2])).toThrow();
    expect(() => service.correlate([1, 2], [1, Number.POSITIVE_INFINITY])).toThrow();
  });

  it('computes Pearson r = 1 for perfectly correlated series', () => {
    expect(service.correlate([1, 2, 3], [2, 4, 6])).toBe(1);
  });
});
