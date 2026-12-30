/**
 * Second-Hit Cache Admission Filter [CACHE-SYS-08]
 * Admits keys into the main cache only after observing at least two accesses.
 */
export class BloomCacheAdmissionService<V = unknown> {
  private readonly probation = new Set<string>();
  private readonly mainCache = new Map<string, V>();
  private readonly maxProbation = 10000;

  public recordAndAdmit(key: string, value: V): boolean {
    if (this.mainCache.has(key)) {
      this.mainCache.set(key, value);
      return true;
    }
    if (this.probation.has(key)) {
      this.probation.delete(key);
      this.mainCache.set(key, value);
      return true;
    }
    if (this.probation.size >= this.maxProbation) {
      const oldest = this.probation.values().next().value;
      if (oldest !== undefined) this.probation.delete(oldest);
    }
    this.probation.add(key);
    return false;
  }

  public get(key: string): V | undefined {
    return this.mainCache.get(key);
  }
}
