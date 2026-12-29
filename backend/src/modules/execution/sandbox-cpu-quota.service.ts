import { BadRequestException } from '@nestjs/common';

/**
 * Cgroup CPU CFS Quota Calculator [EXEC-SANDBOX-01]
 * Converts fractional vCPU limits into Linux CFS period/quota microsecond pairs.
 */
export class SandboxCpuQuotaService {
  private readonly periodUs: number;

  constructor(periodUs = 100_000) {
    this.periodUs = periodUs;
  }

  public computeCfsQuota(cpuLimitCores: number): { cpuPeriodUs: number; cpuQuotaUs: number } {
    if (cpuLimitCores <= 0 || !Number.isFinite(cpuLimitCores)) {
      throw new BadRequestException('cpuLimitCores must be positive');
    }
    return {
      cpuPeriodUs: this.periodUs,
      cpuQuotaUs: Math.max(1000, Math.round(cpuLimitCores * this.periodUs)),
    };
  }
}
