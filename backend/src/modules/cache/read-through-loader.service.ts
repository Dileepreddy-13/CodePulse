/**
 * Read-Through Cache Loader [CACHE-SYS-12]
 * Tracks cache hits/misses and populates entries transparently from an async origin loader.
 */
export class ReadThroughLoaderService<V = unknown> {
  private readonly ttlMs: number;
  private readonly store = new Map<string, { value: V; expiresAtMs: number }>();
  public hits = 0;
  public misses = 0;

  constructor(ttlMs = 30_000) {
    this.ttlMs = ttlMs;
  }

  public async getOrLoad(key: string, loader: () => Promise<V>, nowMs = Date.now()): Promise<V> {
    const cached = this.store.get(key);
    if (cached && cached.expiresAtMs > nowMs) {
      this.hits += 1;
      return cached.value;
    }
    this.misses += 1;
    const value = await loader();
    this.store.set(key, { value, expiresAtMs: nowMs + this.ttlMs });
    return value;
  }

  public hitRatio(): number {
    const total = this.hits + this.misses;
    return total === 0 ? 0 : Number((this.hits / total).toFixed(4));
  }
}
