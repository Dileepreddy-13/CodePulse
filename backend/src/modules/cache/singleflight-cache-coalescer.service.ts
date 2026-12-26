/**
 * Singleflight Thundering-Herd Suppressor [CACHE-SYS-04]
 * Deduplicates concurrent cache-miss loader promises for the same key.
 */
export class SingleflightCacheCoalescerService {
  private readonly inflight = new Map<string, Promise<unknown>>();
  public loaderExecutions = 0;

  public async do<T>(key: string, loader: () => Promise<T>): Promise<T> {
    const existing = this.inflight.get(key);
    if (existing) {
      return existing as Promise<T>;
    }
    this.loaderExecutions += 1;
    const promise = loader().finally(() => {
      this.inflight.delete(key);
    });
    this.inflight.set(key, promise);
    return promise;
  }
}
