/**
 * Misra-Gries Streaming Heavy-Hitters Tracker [ANALYTICS-ENG-09]
 * Identifies top-K frequent items in O(K) space over unbounded event streams.
 */
export class TopKHeavyHittersService {
  private readonly k: number;
  private readonly counters = new Map<string, number>();

  constructor(k = 5) {
    if (!Number.isInteger(k) || k < 1) {
      throw new Error('k must be a positive integer');
    }
    this.k = k;
  }

  public observe(key: string): void {
    if (typeof key !== 'string' || key.trim().length === 0) {
      throw new Error('key must be a non-empty string');
    }
    const existing = this.counters.get(key);
    if (existing !== undefined) {
      this.counters.set(key, existing + 1);
      return;
    }
    if (this.counters.size < this.k) {
      this.counters.set(key, 1);
      return;
    }
    for (const [candidate, count] of Array.from(this.counters.entries())) {
      if (count <= 1) this.counters.delete(candidate);
      else this.counters.set(candidate, count - 1);
    }
  }

  public topKeys(): string[] {
    return Array.from(this.counters.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([key]) => key);
  }
}
