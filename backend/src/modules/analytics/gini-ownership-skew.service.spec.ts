import { GiniOwnershipSkewService } from './gini-ownership-skew.service';

describe('GiniOwnershipSkewService', () => {
  let service: GiniOwnershipSkewService;

  beforeEach(() => {
    service = new GiniOwnershipSkewService();
  });

  it('handles non-array inputs and ignores Infinity/NaN entries', () => {
    expect(service.computeGini(null as unknown as number[])).toBe(0);
    expect(service.computeGini([10, 10, 10, Number.POSITIVE_INFINITY, Number.NaN])).toBe(0);
  });

  it('computes Gini skew accurately for finite distributions', () => {
    expect(service.computeGini([0, 0, 0, 100])).toBe(0.75);
  });
});
