/**
 * Sliding Time-Window Quantile Estimator [ANALYTICS-ENG-01]
 * Maintains timestamped metric observations within a bounded retention window
 * and computes exact quantiles after evicting expired samples.
 */
export class SlidingWindowQuantileService {
  private readonly windowMs: number;
  private readonly entries: Array<{ ts: number; value: number }> = [];

  constructor(windowMs = 60_000) {
    if (!Number.isFinite(windowMs) || windowMs <= 0) {
      throw new Error('windowMs must be a positive finite number');
    }
    this.windowMs = windowMs;
  }

  public add(value: number, nowMs = Date.now()): void {
    if (!Number.isFinite(value)) {
      throw new Error('value must be a finite number');
    }
    if (!Number.isFinite(nowMs)) {
      throw new Error('nowMs must be a finite number');
    }
    this.evict(nowMs);
    this.entries.push({ ts: nowMs, value });
  }

  private evict(nowMs: number): void {
    const cutoff = nowMs - this.windowMs;
    let writeIdx = 0;
    for (let i = 0; i < this.entries.length; i++) {
      if (this.entries[i].ts > cutoff) {
        this.entries[writeIdx++] = this.entries[i];
      }
    }
    this.entries.length = writeIdx;
  }

  public quantile(q: number, nowMs = Date.now()): number {
    if (!Number.isFinite(q) || q < 0 || q > 1) {
      throw new Error('q must be a finite number in [0, 1]');
    }
    if (!Number.isFinite(nowMs)) {
      throw new Error('nowMs must be a finite number');
    }
    this.evict(nowMs);
    if (this.entries.length === 0) return 0;
    const sorted = this.entries.map((e) => e.value).sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
    return sorted[idx];
  }
}
