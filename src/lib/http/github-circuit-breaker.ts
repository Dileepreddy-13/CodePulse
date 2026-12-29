/**
 * Circuit Breaker Wrapper for Outbound GitHub API Calls (Issue #8528)
 */

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  resetTimeoutMs?: number;
}

export class CircuitOpenError extends Error {
  public readonly statusCode = 503;
  constructor(message = 'GitHub API circuit breaker is OPEN') {
    super(message);
    this.name = 'CircuitOpenError';
  }
}

export class GitHubCircuitBreaker<T = unknown> {
  private state: CircuitState = 'CLOSED';
  private failures = 0;
  private openedAtMs = 0;
  private lastSuccess: T | undefined;
  private hasLastSuccess = false;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = Math.max(1, Math.floor(options.failureThreshold ?? 3));
    this.resetTimeoutMs = Math.max(1, Math.floor(options.resetTimeoutMs ?? 30_000));
  }

  getState(nowMs: number = Date.now()): CircuitState {
    if (this.state === 'OPEN' && nowMs - this.openedAtMs >= this.resetTimeoutMs) {
      this.state = 'HALF_OPEN';
    }
    return this.state;
  }

  async execute(
    fn: () => Promise<T>,
    options?: { fallbackToCache?: boolean; nowMs?: number },
  ): Promise<{ value: T; fromFallback: boolean }> {
    const nowMs = options?.nowMs ?? Date.now();
    const current = this.getState(nowMs);

    if (current === 'OPEN') {
      if (options?.fallbackToCache && this.hasLastSuccess) {
        return { value: this.lastSuccess as T, fromFallback: true };
      }
      throw new CircuitOpenError();
    }

    try {
      const value = await fn();
      this.state = 'CLOSED';
      this.failures = 0;
      this.lastSuccess = value;
      this.hasLastSuccess = true;
      return { value, fromFallback: false };
    } catch (err) {
      this.failures += 1;
      if (current === 'HALF_OPEN' || this.failures >= this.failureThreshold) {
        this.state = 'OPEN';
        this.openedAtMs = nowMs;
      }
      if (options?.fallbackToCache && this.hasLastSuccess) {
        return { value: this.lastSuccess as T, fromFallback: true };
      }
      throw err;
    }
  }
}
