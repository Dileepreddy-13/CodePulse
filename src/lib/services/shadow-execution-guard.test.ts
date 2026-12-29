import { describe, expect, it } from 'vitest';
import {
  runShadowEvaluationWithTimeout,
  ShadowExecutionTimeoutError,
} from './shadow-execution-guard';

describe('Shadow Execution Guard (#8548)', () => {
  it('completes fast evaluations with elapsed and memory metrics', async () => {
    const res = await runShadowEvaluationWithTimeout(async () => 42, 500);
    expect(res.value).toBe(42);
    expect(res.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(res.memoryUsedBytes).toBeGreaterThanOrEqual(0);
  });

  it('aborts runaway submissions and returns structured timeout metadata', async () => {
    let aborted = false;
    try {
      await runShadowEvaluationWithTimeout(
        async (signal) =>
          new Promise((resolve) => {
            signal.addEventListener('abort', () => {
              aborted = true;
            });
            setTimeout(() => resolve('late'), 500);
          }),
        25,
      );
      throw new Error('Expected timeout');
    } catch (err) {
      expect(err).toBeInstanceOf(ShadowExecutionTimeoutError);
      const tErr = err as ShadowExecutionTimeoutError;
      expect(tErr.meta.timedOut).toBe(true);
      expect(tErr.meta.timeoutMs).toBe(25);
      expect(aborted).toBe(true);
    }
  });
});
