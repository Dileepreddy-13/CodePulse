/**
 * Hot-Key Read Replicator [CACHE-SYS-16]
 * Suffixes hot keys across N replica slots to eliminate single-shard Redis bottlenecks.
 */
export class HotkeyReplicationShifterService {
  private readonly replicaCount: number;
  private readonly hotKeys = new Set<string>();
  private readonly maxHotKeys = 10000;

  constructor(replicaCount = 4) {
    this.replicaCount = Math.max(1, replicaCount);
  }

  public markHot(key: string): void {
    if (!this.hotKeys.has(key) && this.hotKeys.size >= this.maxHotKeys) {
      const oldest = this.hotKeys.values().next().value;
      if (oldest !== undefined) this.hotKeys.delete(oldest);
    }
    this.hotKeys.add(key);
  }

  public writeTargets(key: string): string[] {
    if (!this.hotKeys.has(key)) return [key];
    return Array.from({ length: this.replicaCount }, (_, i) => `${key}#rep${i}`);
  }

  public readTarget(key: string, selector = 0): string {
    if (!this.hotKeys.has(key)) return key;
    const slot = Math.abs(selector) % this.replicaCount;
    return `${key}#rep${slot}`;
  }
}
