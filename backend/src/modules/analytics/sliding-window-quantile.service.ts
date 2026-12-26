/**
 * Sliding Time-Window Quantile Estimator [ANALYTICS-ENG-01]
 * Maintains timestamped metric observations within a bounded retention window
 * and computes exact quantiles after evicting expired samples.
 */
export class SlidingWindowQuantileService {
  private readonly windowMs: number;
  private readonly entries: Array<{ ts: number; value: number }> = [];

  constructor(windowMs = 60_000) {
    this.windowMs = windowMs;
  }

  public add(value: number, nowMs = Date.now()): void {
    this.evict(nowMs);
    this.entries.push({ ts: nowMs, value });
  }

  private evict(nowMs: number): void {
    const cutoff = nowMs - this.windowMs;
    while (this.entries.length > 0 && this.entries[0].ts <= cutoff) {
      this.entries.shift();
    }
  }

  public quantile(q: number, nowMs = Date.now()): number {
    this.evict(nowMs);
    if (this.entries.length === 0) return 0;
    const sorted = this.entries.map((e) => e.value).sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
    return sorted[idx];
  }
}
