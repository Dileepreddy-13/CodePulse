/**
 * Two-Queue (2Q) Scan-Resistant Buffer Pool [CACHE-SYS-02]
 * Separates first-time reads (FIFO) from hot re-referenced pages (LRU) to prevent scan pollution.
 */
export class TwoQueueBufferPoolService<V = unknown> {
  private readonly fifoLimit: number;
  private readonly lruLimit: number;
  private readonly fifo = new Map<string, V>();
  private readonly lru = new Map<string, V>();

  constructor(fifoLimit = 4, lruLimit = 8) {
    this.fifoLimit = fifoLimit;
    this.lruLimit = lruLimit;
  }

  public access(key: string): V | undefined {
    if (this.lru.has(key)) {
      const v = this.lru.get(key)!;
      this.lru.delete(key);
      this.lru.set(key, v);
      return v;
    }
    if (this.fifo.has(key)) {
      const v = this.fifo.get(key)!;
      this.fifo.delete(key);
      if (this.lru.size >= this.lruLimit) {
        const oldest = this.lru.keys().next().value;
        if (oldest !== undefined) this.lru.delete(oldest);
      }
      this.lru.set(key, v);
      return v;
    }
    return undefined;
  }

  public insert(key: string, value: V): void {
    if (this.lru.has(key) || this.fifo.has(key)) {
      this.access(key);
      return;
    }
    if (this.fifo.size >= this.fifoLimit) {
      const oldest = this.fifo.keys().next().value;
      if (oldest !== undefined) this.fifo.delete(oldest);
    }
    this.fifo.set(key, value);
  }
}
