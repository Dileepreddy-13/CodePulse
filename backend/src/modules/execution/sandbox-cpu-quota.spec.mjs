import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SandboxCpuQuotaService } from './sandbox-cpu-quota.service.ts';

describe('SandboxCpuQuotaService (EXEC-SANDBOX-01)', () => {
  it('computes accurate CFS period and quota microseconds', () => {
    const svc = new SandboxCpuQuotaService(100_000);
    assert.deepStrictEqual(svc.computeCfsQuota(0.5), { cpuPeriodUs: 100_000, cpuQuotaUs: 50_000 });
    assert.deepStrictEqual(svc.computeCfsQuota(2), { cpuPeriodUs: 100_000, cpuQuotaUs: 200_000 });
  });
});
