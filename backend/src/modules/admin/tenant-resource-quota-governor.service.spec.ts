import { TenantResourceQuotaGovernorService } from './tenant-resource-quota-governor.service';

describe('TenantResourceQuotaGovernorService', () => {
  let service: TenantResourceQuotaGovernorService;

  beforeEach(() => {
    service = new TenantResourceQuotaGovernorService();
    service.setQuota('t1', { maxCpuCores: 4, maxMemoryMb: 2048 });
  });

  it('rejects NaN, Infinity, and negative resource requests', () => {
    expect(service.checkRequest('t1', Number.NaN, 512)).toEqual({
      allowed: false,
      reason: 'INVALID_RESOURCE_REQUEST',
    });
    expect(service.checkRequest('t1', -1, 512)).toEqual({
      allowed: false,
      reason: 'INVALID_RESOURCE_REQUEST',
    });
    expect(service.checkRequest('t1', 2, Number.POSITIVE_INFINITY)).toEqual({
      allowed: false,
      reason: 'INVALID_RESOURCE_REQUEST',
    });
  });

  it('rejects invalid quota definitions in setQuota', () => {
    expect(() => service.setQuota('', { maxCpuCores: 2, maxMemoryMb: 1024 })).toThrow();
    expect(() => service.setQuota('t2', { maxCpuCores: -1, maxMemoryMb: 1024 })).toThrow();
    expect(() => service.setQuota('t2', { maxCpuCores: 2, maxMemoryMb: Number.NaN })).toThrow();
  });
});
