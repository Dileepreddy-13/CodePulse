/**
 * Negative Lookup Cache [CACHE-SYS-05]
 * Caches short-lived NOT_FOUND tombstones to shield backing databases from miss floods.
 */
export class NegativeLookupCacheService {
  private readonly negativeTtlMs: number;
  private readonly tombstones = new Map<string, number>();

  constructor(negativeTtlMs = 15_000) {
    this.negativeTtlMs = negativeTtlMs;
  }

  public markMissing(key: string, nowMs = Date.now()): void {
    this.tombstones.set(key, nowMs + this.negativeTtlMs);
  }

  public isKnownMissing(key: string, nowMs = Date.now()): boolean {
    const exp = this.tombstones.get(key);
    if (exp === undefined) return false;
    if (exp <= nowMs) {
      this.tombstones.delete(key);
      return false;
    }
    return true;
  }

  public clear(key: string): void {
    this.tombstones.delete(key);
  }
}
