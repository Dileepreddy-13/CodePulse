import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { IqrOutlierSanitizerService } from './iqr-outlier-sanitizer.service.ts';

describe('IqrOutlierSanitizerService (ANALYTICS-ENG-12)', () => {
  it('strips extreme spike outliers while preserving normal distribution', () => {
    const svc = new IqrOutlierSanitizerService();
    const cleaned = svc.filterOutliers([10, 11, 12, 13, 12, 11, 10, 9999]);
    assert.ok(!cleaned.includes(9999));
    assert.strictEqual(cleaned.length, 7);
  });
});
