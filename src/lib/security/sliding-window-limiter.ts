/**
 * Sliding-Window Rate Limiter (Issue #8513)
 */

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtSec: number;
  retryAfterSec: number;
  headers: Record<string, string>;
}

export class SlidingWindowRateLimiter {
  private readonly hitsByKey = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  consume(key: string, nowMs: number = Date.now()): RateLimitDecision {
    const windowStart = nowMs - this.windowMs;
    const recent = (this.hitsByKey.get(key) ?? []).filter((ts) => ts > windowStart);

    const oldest = recent[0] ?? nowMs;
    const resetAtMs = oldest + this.windowMs;
    const resetAtSec = Math.ceil(resetAtMs / 1000);

    if (recent.length >= this.limit) {
      this.hitsByKey.set(key, recent);
      const retryAfterSec = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));
      return {
        allowed: false,
        limit: this.limit,
        remaining: 0,
        resetAtSec,
        retryAfterSec,
        headers: {
          'X-RateLimit-Limit': String(this.limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(resetAtSec),
          'Retry-After': String(retryAfterSec),
        },
      };
    }

    recent.push(nowMs);
    this.hitsByKey.set(key, recent);
    const remaining = Math.max(0, this.limit - recent.length);
    return {
      allowed: true,
      limit: this.limit,
      remaining,
      resetAtSec,
      retryAfterSec: 0,
      headers: {
        'X-RateLimit-Limit': String(this.limit),
        'X-RateLimit-Remaining': String(remaining),
        'X-RateLimit-Reset': String(resetAtSec),
      },
    };
  }
}
