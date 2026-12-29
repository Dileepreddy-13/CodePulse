/**
 * Write-Through Cache Synchronizer [CACHE-SYS-13]
 * Persists mutations synchronously to the origin sink before updating local cache state.
 */
export class WriteThroughJournalService<V = unknown> {
  private readonly cache = new Map<string, V>();

  public async writeThrough(
    key: string,
    value: V,
    persistFn: (k: string, v: V) => Promise<void>,
  ): Promise<void> {
    await persistFn(key, value);
    this.cache.set(key, value);
  }

  public get(key: string): V | undefined {
    return this.cache.get(key);
  }
}
