import { BadRequestException } from '@nestjs/common';

/**
 * Misra-Gries Streaming Heavy-Hitters Tracker [ANALYTICS-ENG-09]
 * Identifies top-K frequent items in O(K) space over unbounded event streams.
 */
export class TopKHeavyHittersService {
  private readonly k: number;
  private readonly counters = new Map<string, number>();

  constructor(k = 5) {
    if (k < 1) throw new BadRequestException('k must be >= 1');
    this.k = k;
  }

  public observe(key: string): void {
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
      .sort((a, b) => b[1] - a[1])
      .map(([key]) => key);
  }
}
