/**
 * Shadow Coding Execution Timeout & Memory Accounting (Issue #8548)
 */

export interface ShadowExecutionTimeoutMeta {
  timedOut: true;
  timeoutMs: number;
  elapsedMs: number;
  memoryUsedBytes: number;
}

export class ShadowExecutionTimeoutError extends Error {
  constructor(public readonly meta: ShadowExecutionTimeoutMeta) {
    super(`Shadow coding evaluation timed out after ${meta.timeoutMs}ms`);
    this.name = 'ShadowExecutionTimeoutError';
  }
}

export interface ShadowExecutionResult<T> {
  value: T;
  elapsedMs: number;
  memoryUsedBytes: number;
}

export async function runShadowEvaluationWithTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
): Promise<ShadowExecutionResult<T>> {
  const safeTimeoutMs = Math.max(1, Math.floor(timeoutMs));
  const controller = new AbortController();
  const startMs = Date.now();
  const memBefore = process.memoryUsage().heapUsed;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      const elapsedMs = Math.max(0, Date.now() - startMs);
      const memoryUsedBytes = Math.max(0, process.memoryUsage().heapUsed - memBefore);
      reject(
        new ShadowExecutionTimeoutError({
          timedOut: true,
          timeoutMs: safeTimeoutMs,
          elapsedMs,
          memoryUsedBytes,
        }),
      );
    }, safeTimeoutMs);
  });

  try {
    const value = await Promise.race([fn(controller.signal), timeoutPromise]);
    return {
      value,
      elapsedMs: Math.max(0, Date.now() - startMs),
      memoryUsedBytes: Math.max(0, process.memoryUsage().heapUsed - memBefore),
    };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
