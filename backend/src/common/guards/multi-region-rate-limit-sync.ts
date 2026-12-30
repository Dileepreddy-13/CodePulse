import { BadRequestException } from '@nestjs/common';

export interface RegionCounterState {
  regionId: string;
  counters: Record<string, number>;
}

export class MultiRegionRateLimitSync {
  private readonly states = new Map<string, Map<string, number>>();
  private readonly maxRegions = 1000;

  increment(regionId: string, key: string, amount = 1): number {
    if (amount < 0) {
      throw new BadRequestException('amount must be non-negative');
    }
    const bucket = this.getOrCreate(regionId);
    const next = (bucket.get(key) ?? 0) + amount;
    bucket.set(key, next);
    return next;
  }

  mergeFrom(remote: RegionCounterState): void {
    const bucket = this.getOrCreate(remote.regionId);
    for (const [key, val] of Object.entries(remote.counters)) {
      bucket.set(key, Math.max(bucket.get(key) ?? 0, val));
    }
  }

  getGlobalCount(key: string): number {
    let total = 0;
    for (const bucket of this.states.values()) {
      total += bucket.get(key) ?? 0;
    }
    return total;
  }

  exportRegion(regionId: string): RegionCounterState {
    const bucket = this.getOrCreate(regionId);
    return { regionId, counters: Object.fromEntries(bucket.entries()) };
  }

  private getOrCreate(regionId: string): Map<string, number> {
    let bucket = this.states.get(regionId);
    if (!bucket) {
      if (this.states.size >= this.maxRegions) {
        const oldest = this.states.keys().next().value;
        if (oldest !== undefined) this.states.delete(oldest);
      }
      bucket = new Map();
      this.states.set(regionId, bucket);
    }
    return bucket;
  }
}
