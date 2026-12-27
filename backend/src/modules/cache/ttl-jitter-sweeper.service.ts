/**
 * TTL Jitter Sweeper [CACHE-SYS-09]
 * Adds bounded random jitter to cache TTLs to desynchronize mass expirations.
 */
import { randomInt } from 'node:crypto';

export class TtlJitterSweeperService {
  private readonly maxJitterRatio: number;

  constructor(maxJitterRatio = 0.2) {
    this.maxJitterRatio = maxJitterRatio;
  }

  public computeJitteredTtlMs(baseTtlMs: number, randomUnit = randomInt(0, 1_000_000) / 1_000_000): number {
    const spread = baseTtlMs * this.maxJitterRatio;
    const offset = (randomUnit * 2 - 1) * spread;
    return Math.max(1, Math.round(baseTtlMs + offset));
  }
}
