/**
 * Singleflight TTL Cache for Analytics Request Coalescing (Issue #8533)
 */

interface CacheEntry<T> {
  value: T;
  expiresAtMs: number;
}

export interface SingleflightCacheStats {
  hits: number;
  misses: number;
  coalesced: number;
}

export class SingleflightTtlCache<T = unknown> {
  private readonly cache = new Map<string, CacheEntry<T>>();
  private readonly inFlight = new Map<string, Promise<T>>();
  private hits = 0;
  private misses = 0;
  private coalesced = 0;

  async getOrLoad(
    key: string,
    loader: () => Promise<T>,
    ttlMs: number,
    nowMs: number = Date.now(),
  ): Promise<T> {
    const existing = this.cache.get(key);
    if (existing && nowMs < existing.expiresAtMs) {
      this.hits += 1;
      return existing.value;
    }

    const active = this.inFlight.get(key);
    if (active) {
      this.coalesced += 1;
      return active;
    }

    this.misses += 1;
    const promise = loader()
      .then((value) => {
        if (ttlMs > 0) {
          this.cache.set(key, { value, expiresAtMs: nowMs + ttlMs });
        }
        return value;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    return promise;
  }

  getStats(): SingleflightCacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      coalesced: this.coalesced,
    };
  }

  clear(): void {
    this.cache.clear();
  }
}
