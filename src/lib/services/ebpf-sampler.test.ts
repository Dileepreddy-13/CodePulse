import { describe, expect, it } from 'vitest';
import { EbpfEventSampler } from './ebpf-sampler';

describe('EbpfEventSampler (#8546)', () => {
  it('supports 0.0, 1.0, and fractional sampling ratios while tracking dropped events', () => {
    const dropAll = new EbpfEventSampler(0.0);
    expect(dropAll.filterBatch(['e1', 'e2', 'e3'])).toEqual([]);
    expect(dropAll.getStats()).toEqual({
      samplingRate: 0,
      received: 3,
      sampled: 0,
      dropped: 3,
    });

    const keepAll = new EbpfEventSampler(1.0);
    expect(keepAll.filterBatch(['e1', 'e2'])).toEqual(['e1', 'e2']);
    expect(keepAll.getStats().dropped).toBe(0);

    let step = 0;
    const vals = [0.1, 0.9, 0.4, 0.8];
    const half = new EbpfEventSampler(0.5, () => vals[step++ % vals.length]);
    expect(half.filterBatch([1, 2, 3, 4])).toEqual([1, 3]);
    expect(half.getStats().dropped).toBe(2);
  });

  it('rejects out-of-range sampling rates', () => {
    expect(() => new EbpfEventSampler(-0.1)).toThrow(RangeError);
    expect(() => new EbpfEventSampler(1.5)).toThrow(RangeError);
  });
});
