import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TestSuiteAggregatorService } from './test-suite-aggregator.service.ts';

describe('TestSuiteAggregatorService (EXEC-SANDBOX-19)', () => {
  it('computes weighted score and peak resource usage', () => {
    const agg = new TestSuiteAggregatorService();
    const res = agg.summarize([
      { passed: true, weight: 30, timeMs: 12, memoryKb: 1024 },
      { passed: false, weight: 70, timeMs: 45, memoryKb: 2048 },
    ]);
    assert.deepStrictEqual(res, { scorePct: 30, passedCount: 1, maxTimeMs: 45, peakMemoryKb: 2048 });
  });
});
