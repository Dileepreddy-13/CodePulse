import { randomInt } from 'node:crypto';
import { DeadlockRetryConfig } from '../../types/db';

export class DeadlockRetryCoordinatorService {
  constructor(private readonly config: DeadlockRetryConfig = { maxRetries: 3, initialBackoffMs: 50, maxBackoffMs: 1000 }) {}

  public isDeadlockError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const errObj = error as { code?: string; message?: string };
    const code = errObj.code || '';
    const message = (errObj.message || '').toLowerCase();
    return code === '40P01' || code === '40001' || message.includes('deadlock detected') || message.includes('could not serialize access');
  }

  public calculateBackoff(attempt: number, randomMultiplier: number = randomInt(0, 1_000_000) / 1_000_000): number {
    const base = this.config.initialBackoffMs * Math.pow(2, attempt);
    const clamped = Math.min(base, this.config.maxBackoffMs);
    // Full jitter
    return Math.floor(clamped * randomMultiplier);
  }

  public async executeWithRetry<T>(operation: (attempt: number) => Promise<T>): Promise<{ result: T; attempts: number }> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        const result = await operation(attempt);
        return { result, attempts: attempt + 1 };
      } catch (err: unknown) {
        lastError = err;
        if (!this.isDeadlockError(err) || attempt === this.config.maxRetries) {
          throw err;
        }
      }
    }
    throw lastError;
  }
}
