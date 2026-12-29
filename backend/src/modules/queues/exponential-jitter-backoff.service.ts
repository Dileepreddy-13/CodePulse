/**
 * Full-Jitter Exponential Backoff Calculator [QUEUE-SCHED-04]
 * Computes bounded randomized retry delays and routes exhausted jobs to DLQ.
 */

import { randomInt } from 'node:crypto';

export class ExponentialJitterBackoffService {
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly maxAttempts: number;

  constructor(baseDelayMs = 100, maxDelayMs = 10_000, maxAttempts = 5) {
    this.baseDelayMs = baseDelayMs;
    this.maxDelayMs = maxDelayMs;
    this.maxAttempts = maxAttempts;
  }

  public computeDelayMs(attempt: number, randomFactor = randomInt(0, 1_000_000) / 1_000_000): number {
    const exp = Math.min(this.maxDelayMs, this.baseDelayMs * Math.pow(2, Math.max(0, attempt - 1)));
    return Math.floor(exp * Math.min(1, Math.max(0, randomFactor)));
  }

  public shouldDeadLetter(attempt: number): boolean {
    return attempt >= this.maxAttempts;
  }
}
