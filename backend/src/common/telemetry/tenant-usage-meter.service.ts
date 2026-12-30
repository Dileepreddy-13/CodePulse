import { Injectable } from '@nestjs/common';

export interface TenantUsageEvent {
  tenantId: string;
  bytes?: number;
  computeMs?: number;
  timestamp?: Date;
}

export interface TenantUsageBucket {
  tenantId: string;
  hourBucket: string; // YYYY-MM-DDTHH:00:00Z
  requests: number;
  bytes: number;
  computeMs: number;
}

/**
 * Formats a UTC date into an hourly bucket key (`YYYY-MM-DDTHH:00:00Z`).
 */
export function toHourlyBucket(date: Date = new Date()): string {
  const iso = date.toISOString();
  return `${iso.slice(0, 13)}:00:00Z`;
}

@Injectable()
export class TenantUsageMeterService {
  private readonly buckets = new Map<string, TenantUsageBucket>();
  private readonly maxBuckets = 10000;
  private droppedEvents = 0;

  private key(tenantId: string, hourBucket: string): string {
    return `${tenantId}::${hourBucket}`;
  }

  /**
   * Non-blocking per-tenant usage recorder.
   * Never throws into the caller's request path even on malformed inputs or sink failures.
   */
  record(event: TenantUsageEvent): boolean {
    try {
      const tenantId = event?.tenantId?.trim();
      if (!tenantId) {
        this.droppedEvents += 1;
        return false;
      }

      const timestamp =
        event.timestamp instanceof Date && !Number.isNaN(event.timestamp.getTime())
          ? event.timestamp
          : new Date();
      const hourBucket = toHourlyBucket(timestamp);
      const bucketKey = this.key(tenantId, hourBucket);

      const safeBytes =
        typeof event.bytes === 'number' && Number.isFinite(event.bytes) && event.bytes >= 0
          ? Math.floor(event.bytes)
          : 0;
      const safeComputeMs =
        typeof event.computeMs === 'number' &&
        Number.isFinite(event.computeMs) &&
        event.computeMs >= 0
          ? event.computeMs
          : 0;

      const existing = this.buckets.get(bucketKey);
      if (existing) {
        existing.requests += 1;
        existing.bytes += safeBytes;
        existing.computeMs = Number((existing.computeMs + safeComputeMs).toFixed(3));
      } else {
        if (this.buckets.size >= this.maxBuckets) {
          const oldest = this.buckets.keys().next().value;
          if (oldest !== undefined) this.buckets.delete(oldest);
        }
        this.buckets.set(bucketKey, {
          tenantId,
          hourBucket,
          requests: 1,
          bytes: safeBytes,
          computeMs: Number(safeComputeMs.toFixed(3)),
        });
      }
      return true;
    } catch {
      this.droppedEvents += 1;
      return false;
    }
  }

  /**
   * Returns aggregated usage buckets filtered optionally by tenantId and/or hourBucket.
   */
  getUsage(filter?: { tenantId?: string; hourBucket?: string }): TenantUsageBucket[] {
    const out: TenantUsageBucket[] = [];
    for (const bucket of this.buckets.values()) {
      if (filter?.tenantId && bucket.tenantId !== filter.tenantId) continue;
      if (filter?.hourBucket && bucket.hourBucket !== filter.hourBucket) continue;
      out.push({ ...bucket });
    }
    return out.sort(
      (a, b) =>
        a.hourBucket.localeCompare(b.hourBucket) ||
        a.tenantId.localeCompare(b.tenantId),
    );
  }

  getDroppedCount(): number {
    return this.droppedEvents;
  }

  /**
   * Fires metering asynchronously on the next microtask so it never blocks request latency.
   */
  recordNonBlocking(
    event: TenantUsageEvent,
    onError?: (err: unknown) => void,
  ): void {
    queueMicrotask(() => {
      try {
        this.record(event);
      } catch (err) {
        this.droppedEvents += 1;
        onError?.(err);
      }
    });
  }
}
