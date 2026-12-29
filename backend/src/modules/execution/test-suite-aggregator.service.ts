/**
 * Weighted Testcase Suite Scorer [EXEC-SANDBOX-19]
 * Aggregates per-testcase verdicts, total points, and peak memory/time metrics.
 */
export interface CaseResult {
  passed: boolean;
  weight: number;
  timeMs: number;
  memoryKb: number;
}

export class TestSuiteAggregatorService {
  public summarize(cases: ReadonlyArray<CaseResult>): {
    scorePct: number;
    passedCount: number;
    maxTimeMs: number;
    peakMemoryKb: number;
  } {
    const totalWeight = cases.reduce((a, c) => a + c.weight, 0);
    const earnedWeight = cases.reduce((a, c) => a + (c.passed ? c.weight : 0), 0);
    const passedCount = cases.filter((c) => c.passed).length;
    const maxTimeMs = cases.reduce((m, c) => Math.max(m, c.timeMs), 0);
    const peakMemoryKb = cases.reduce((m, c) => Math.max(m, c.memoryKb), 0);
    return {
      scorePct: totalWeight > 0 ? Number(((earnedWeight / totalWeight) * 100).toFixed(2)) : 0,
      passedCount,
      maxTimeMs,
      peakMemoryKb,
    };
  }
}
