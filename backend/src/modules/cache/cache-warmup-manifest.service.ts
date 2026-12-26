/**
 * Priority-Ordered Cache Warmup Manifest Planner [CACHE-SYS-17]
 * Plans ordered cache preloading batches sorted by historical access frequency.
 */
export interface WarmupCandidate {
  key: string;
  hitsPerMin: number;
}

export class CacheWarmupManifestService {
  public planBatches(candidates: ReadonlyArray<WarmupCandidate>, batchSize = 50): string[][] {
    const sorted = [...candidates]
      .sort((a, b) => b.hitsPerMin - a.hitsPerMin)
      .map((c) => c.key);
    const batches: string[][] = [];
    for (let i = 0; i < sorted.length; i += batchSize) {
      batches.push(sorted.slice(i, i + batchSize));
    }
    return batches;
  }
}
