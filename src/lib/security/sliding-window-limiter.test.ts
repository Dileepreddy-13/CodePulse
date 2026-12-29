import { describe, expect, it } from 'vitest';
import { SlidingWindowRateLimiter } from './sliding-window-limiter';

describe('SlidingWindowRateLimiter (#8513)', () => {
  it('enforces limit across sliding window and resets cleanly after window elapses', () => {
    const limiter = new SlidingWindowRateLimiter(2, 1_000);
    expect(limiter.consume('ip:1.2.3.4', 100).allowed).toBe(true);
    expect(limiter.consume('ip:1.2.3.4', 500).remaining).toBe(0);

    const blocked = limiter.consume('ip:1.2.3.4', 900);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(blocked.headers['Retry-After']).toBeTruthy();

    // After 100ms + 1000ms = 1100ms, the first request slides out
    const reset = limiter.consume('ip:1.2.3.4', 1_101);
    expect(reset.allowed).toBe(true);
  });
});
