import { BadRequestException, Injectable, Logger } from '@nestjs/common';

export interface TenantQuota {
  maxCpuCores: number;
  maxMemoryMb: number;
}

@Injectable()
export class TenantResourceQuotaGovernorService {
  private readonly logger = new Logger(TenantResourceQuotaGovernorService.name);
  private quotas = new Map<string, TenantQuota>();
  private readonly maxQuotas = 10000;

  public setQuota(tenantId: string, quota: TenantQuota): void {
    if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new BadRequestException('tenantId must be a non-empty string');
    }
    if (
      !quota ||
      !Number.isFinite(quota.maxCpuCores) ||
      quota.maxCpuCores < 0 ||
      !Number.isFinite(quota.maxMemoryMb) ||
      quota.maxMemoryMb < 0
    ) {
      throw new BadRequestException('Quota limits must be finite non-negative numbers');
    }
    if (!this.quotas.has(tenantId) && this.quotas.size >= this.maxQuotas) {
      const oldest = this.quotas.keys().next().value;
      if (oldest !== undefined) this.quotas.delete(oldest);
    }
    this.quotas.set(tenantId, { ...quota });
  }

  public checkRequest(tenantId: string, cpuReq: number, memReq: number): { allowed: boolean; reason?: string } {
    if (!Number.isFinite(cpuReq) || cpuReq < 0 || !Number.isFinite(memReq) || memReq < 0) {
      return { allowed: false, reason: 'INVALID_RESOURCE_REQUEST' };
    }

    const q = this.quotas.get(tenantId);
    if (!q) return { allowed: true };

    if (cpuReq > q.maxCpuCores) {
      return { allowed: false, reason: 'EXCEEDED_CPU_QUOTA' };
    }
    if (memReq > q.maxMemoryMb) {
      return { allowed: false, reason: 'EXCEEDED_MEMORY_QUOTA' };
    }

    return { allowed: true };
  }
}
