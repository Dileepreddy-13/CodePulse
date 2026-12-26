/**
 * Sliding-Expiration Session Cache [CACHE-SYS-20]
 * Extends entry expiration window on every valid read until max idle TTL elapses.
 */
export class SlidingTtlRefresherService<V = unknown> {
  private readonly slidingTtlMs: number;
  private readonly store = new Map<string, { value: V; expiresAtMs: number }>();

  constructor(slidingTtlMs = 60_000) {
    this.slidingTtlMs = slidingTtlMs;
  }

  public set(key: string, value: V, nowMs = Date.now()): void {
    this.store.set(key, { value, expiresAtMs: nowMs + this.slidingTtlMs });
  }

  public touchAndGet(key: string, nowMs = Date.now()): V | undefined {
    const entry = this.store.get(key);
    if (!entry || entry.expiresAtMs <= nowMs) {
      this.store.delete(key);
      return undefined;
    }
    entry.expiresAtMs = nowMs + this.slidingTtlMs;
    return entry.value;
  }
}
