/**
 * Least-Frequently-Used (LFU) Cache Evictor [CACHE-SYS-01]
 * Evicts the least-frequently accessed key (breaking ties by oldest access).
 */
export class LfuCacheEvictorService<V = unknown> {
  private readonly capacity: number;
  private readonly values = new Map<string, { val: V; freq: number; seq: number }>();
  private tick = 0;

  constructor(capacity = 128) {
    this.capacity = capacity;
  }

  public get(key: string): V | undefined {
    const entry = this.values.get(key);
    if (!entry) return undefined;
    entry.freq += 1;
    this.tick += 1;
    entry.seq = this.tick;
    return entry.val;
  }

  public put(key: string, val: V): void {
    if (this.capacity <= 0) return;
    this.tick += 1;
    const existing = this.values.get(key);
    if (existing) {
      existing.val = val;
      existing.freq += 1;
      existing.seq = this.tick;
      return;
    }
    if (this.values.size >= this.capacity) {
      let victimKey = '';
      let minFreq = Infinity;
      let minSeq = Infinity;
      for (const [k, e] of this.values.entries()) {
        if (e.freq < minFreq || (e.freq === minFreq && e.seq < minSeq)) {
          minFreq = e.freq;
          minSeq = e.seq;
          victimKey = k;
        }
      }
      if (victimKey) this.values.delete(victimKey);
    }
    this.values.set(key, { val, freq: 1, seq: this.tick });
  }
}
