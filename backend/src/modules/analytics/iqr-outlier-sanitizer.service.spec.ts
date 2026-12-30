import { IqrOutlierSanitizerService } from './iqr-outlier-sanitizer.service';

describe('IqrOutlierSanitizerService', () => {
  let service: IqrOutlierSanitizerService;

  beforeEach(() => {
    service = new IqrOutlierSanitizerService();
  });

  it('ignores NaN/Infinity elements and handles non-array inputs safely', () => {
    expect(service.filterOutliers(null as unknown as number[])).toEqual([]);
    expect(service.filterOutliers([10, 12, 11, 13, Number.NaN, Number.POSITIVE_INFINITY, 200])).toEqual([
      10, 11, 12, 13,
    ]);
  });
});
