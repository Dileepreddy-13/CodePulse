/**
 * Write-Behind Dirty Cache Coalescer [CACHE-SYS-03]
 * Buffers repeated writes to the same key in memory and flushes only the latest state.
 */
export class WriteBehindCoalescerService<V = unknown> {
  private readonly store = new Map<string, V>();
  private readonly dirtyKeys = new Set<string>();
  private readonly maxDirtyKeys = 10000;

  public write(key: string, value: V): void {
    if (!this.dirtyKeys.has(key) && this.dirtyKeys.size >= this.maxDirtyKeys) {
      const oldest = this.dirtyKeys.values().next().value;
      if (oldest !== undefined) this.dirtyKeys.delete(oldest);
    }
    this.store.set(key, value);
    this.dirtyKeys.add(key);
  }

  public read(key: string): V | undefined {
    return this.store.get(key);
  }

  public flushDirty(): Array<{ key: string; value: V }> {
    const batch: Array<{ key: string; value: V }> = [];
    for (const key of this.dirtyKeys) {
      if (this.store.has(key)) {
        batch.push({ key, value: this.store.get(key)! });
      }
    }
    this.dirtyKeys.clear();
    return batch;
  }
}
