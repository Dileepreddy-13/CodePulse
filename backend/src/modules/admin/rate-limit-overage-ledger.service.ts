import { BadRequestException, Injectable, Logger } from '@nestjs/common';

export interface OverageRecord {
  tenantId: string;
  overageRequests: number;
  costPerOverage: number;
  settledAmountUsd: number;
}

@Injectable()
export class RateLimitOverageLedgerService {
  private readonly logger = new Logger(RateLimitOverageLedgerService.name);
  private overages = new Map<string, number>(); // tenantId -> count
  private readonly maxTenants = 10000;

  public recordOverage(tenantId: string, count: number): number {
    if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new BadRequestException('tenantId must be a non-empty string');
    }
    if (!Number.isInteger(count) || count < 0) {
      throw new BadRequestException('count must be a non-negative integer');
    }
    if (!this.overages.has(tenantId) && this.overages.size >= this.maxTenants) {
      const oldest = this.overages.keys().next().value;
      if (oldest !== undefined) this.overages.delete(oldest);
    }
    const cur = (this.overages.get(tenantId) || 0) + count;
    this.overages.set(tenantId, cur);
    return cur;
  }

  public settleOverage(tenantId: string, costPerThousand: number = 0.50): OverageRecord {
    if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new BadRequestException('tenantId must be a non-empty string');
    }
    if (!Number.isFinite(costPerThousand) || costPerThousand < 0) {
      throw new BadRequestException('costPerThousand must be a finite non-negative number');
    }
    const count = this.overages.get(tenantId) || 0;
    const cost = (count / 1000) * costPerThousand;
    this.overages.set(tenantId, 0); // Clear after settlement

    return {
      tenantId,
      overageRequests: count,
      costPerOverage: costPerThousand,
      settledAmountUsd: Math.round(cost * 100) / 100
    };
  }
}
