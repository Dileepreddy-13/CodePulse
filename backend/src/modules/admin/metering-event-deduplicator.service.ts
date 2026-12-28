import { BadRequestException, Injectable, Logger } from '@nestjs/common';

export interface UsageEvent {
  idempotencyKey: string;
  tenantId: string;
  units: number;
}

@Injectable()
export class MeteringEventDeduplicatorService {
  private readonly logger = new Logger(MeteringEventDeduplicatorService.name);
  public static readonly MAX_TRACKED_KEYS = 100_000;
  private processedKeys = new Set<string>();

  public processUsageEvent(event: UsageEvent): { ingested: boolean; unitsApplied: number } {
    if (!event || typeof event.tenantId !== 'string' || event.tenantId.trim().length === 0) {
      throw new BadRequestException('tenantId must be a non-empty string');
    }
    if (typeof event.idempotencyKey !== 'string' || event.idempotencyKey.trim().length === 0) {
      throw new BadRequestException('idempotencyKey must be a non-empty string');
    }
    if (!Number.isFinite(event.units) || event.units < 0) {
      throw new BadRequestException('units must be a finite non-negative number');
    }

    const scopedKey = `${event.tenantId}:${event.idempotencyKey}`;
    if (this.processedKeys.has(scopedKey)) {
      this.logger.warn(`Duplicate billing usage event rejected: ${scopedKey}`);
      return { ingested: false, unitsApplied: 0 };
    }

    if (this.processedKeys.size >= MeteringEventDeduplicatorService.MAX_TRACKED_KEYS) {
      const oldestKey = this.processedKeys.values().next().value;
      if (oldestKey !== undefined) {
        this.processedKeys.delete(oldestKey);
      }
    }

    this.processedKeys.add(scopedKey);
    return { ingested: true, unitsApplied: event.units };
  }
}
