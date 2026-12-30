import { TenantUsageMeteringDaemon } from './tenant-usage-metering-daemon.service';

describe('TenantUsageMeteringDaemon', () => {
  let daemon: TenantUsageMeteringDaemon;

  beforeEach(() => {
    daemon = new TenantUsageMeteringDaemon();
  });

  it('rejects blank tenantId and negative/NaN usage metrics', () => {
    expect(() => daemon.calculateBillableUsage('', 10, 10, 1)).toThrow();
    expect(() => daemon.calculateBillableUsage('t1', -1, 10, 1)).toThrow();
    expect(() => daemon.calculateBillableUsage('t1', 10, Number.NaN, 1)).toThrow();
    expect(() => daemon.calculateBillableUsage('t1', 10, 10, -0.5)).toThrow();
  });

  it('calculates non-negative billable usage accurately', () => {
    const res = daemon.calculateBillableUsage('t1', 1000, 2000, 10);
    expect(res.calculatedCostUsd).toBe(0.53);
  });
});
