/**
 * Warm MicroVM Pool Pre-Scaler [EXEC-SANDBOX-05]
 * Computes spawn/drain deltas to keep idle runner headroom within target bounds.
 */
export class WarmVmPoolBalancerService {
  private readonly minIdle: number;
  private readonly maxIdle: number;
  private readonly maxTotal: number;

  constructor(minIdle = 5, maxIdle = 15, maxTotal = 100) {
    this.minIdle = minIdle;
    this.maxIdle = maxIdle;
    this.maxTotal = maxTotal;
  }

  public reconcile(idleCount: number, busyCount: number): { action: 'SPAWN' | 'DRAIN' | 'HOLD'; count: number } {
    const total = idleCount + busyCount;
    if (idleCount < this.minIdle && total < this.maxTotal) {
      const needed = Math.min(this.minIdle - idleCount, this.maxTotal - total);
      return { action: 'SPAWN', count: needed };
    }
    if (idleCount > this.maxIdle) {
      return { action: 'DRAIN', count: idleCount - this.maxIdle };
    }
    return { action: 'HOLD', count: 0 };
  }
}
