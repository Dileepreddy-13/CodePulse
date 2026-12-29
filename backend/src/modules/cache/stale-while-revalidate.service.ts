/**
 * Stale-While-Revalidate (SWR) Cache Controller [CACHE-SYS-07]
 * Serves fresh hits, serves stale hits while signaling background refresh, and expires hard TTLs.
 */
export type SwrStatus = 'FRESH' | 'STALE_REVALIDATE' | 'EXPIRED';

interface SwrEntry<V> {
  value: V;
  staleAtMs: number;
  expiresAtMs: number;
}

export class StaleWhileRevalidateService<V = unknown> {
  private readonly store = new Map<string, SwrEntry<V>>();

  public set(key: string, value: V, freshMs: number, staleWindowMs: number, nowMs = Date.now()): void {
    this.store.set(key, {
      value,
      staleAtMs: nowMs + freshMs,
      expiresAtMs: nowMs + freshMs + staleWindowMs,
    });
  }

  public getWithPolicy(key: string, nowMs = Date.now()): { status: SwrStatus; value?: V } {
    const entry = this.store.get(key);
    if (!entry || nowMs >= entry.expiresAtMs) {
      this.store.delete(key);
      return { status: 'EXPIRED' };
    }
    if (nowMs >= entry.staleAtMs) {
      return { status: 'STALE_REVALIDATE', value: entry.value };
    }
    return { status: 'FRESH', value: entry.value };
  }
}
