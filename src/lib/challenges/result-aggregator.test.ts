import { describe, expect, it } from 'vitest';
import {
  aggregateChallengeSubmission,
  HIDDEN_PLACEHOLDER,
  TRUNCATION_SUFFIX,
} from './result-aggregator';

describe('aggregateChallengeSubmission', () => {
  it('aggregates counts, runtime, and peak memory deterministically', () => {
    const summary = aggregateChallengeSubmission([
      { id: 't2', passed: false, runtimeMs: 15.5, memoryKb: 512, stdout: 'out2' },
      { id: 't1', passed: true, runtimeMs: 10.25, memoryKb: 1024, stdout: 'out1' },
    ]);

    expect(summary.totalCount).toBe(2);
    expect(summary.passedCount).toBe(1);
    expect(summary.failedCount).toBe(1);
    expect(summary.allPassed).toBe(false);
    expect(summary.totalRuntimeMs).toBe(25.75);
    expect(summary.peakMemoryKb).toBe(1024);
    expect(summary.cases.map((c) => c.id)).toEqual(['t1', 't2']);
  });

  it('caps oversized stdout/stderr payloads', () => {
    const huge = 'x'.repeat(500);
    const summary = aggregateChallengeSubmission(
      [{ id: 't1', passed: true, runtimeMs: 5, stdout: huge, stderr: huge }],
      { maxOutputChars: 100 },
    );

    const c = summary.cases[0];
    expect(c.truncated).toBe(true);
    expect(c.stdout.length).toBeLessThanOrEqual(100);
    expect(c.stdout.endsWith(TRUNCATION_SUFFIX)).toBe(true);
    expect(c.stderr.length).toBeLessThanOrEqual(100);
  });

  it('masks hidden test-case inputs and outputs on failure', () => {
    const summary = aggregateChallengeSubmission([
      {
        id: 'secret-1',
        passed: false,
        hidden: true,
        input: 'TOP_SECRET_INPUT',
        expectedOutput: '42',
        actualOutput: '41',
        stdout: 'debug leak',
        stderr: 'stack leak',
        runtimeMs: 8,
      },
    ]);

    const c = summary.cases[0];
    expect(c.input).toBe(HIDDEN_PLACEHOLDER);
    expect(c.expectedOutput).toBe(HIDDEN_PLACEHOLDER);
    expect(c.actualOutput).toBe(HIDDEN_PLACEHOLDER);
    expect(c.stdout).toBe('');
    expect(c.stderr).toBe('');
  });
});
