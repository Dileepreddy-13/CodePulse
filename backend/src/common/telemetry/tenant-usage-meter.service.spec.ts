import {
  TenantUsageMeterService,
  toHourlyBucket,
} from './tenant-usage-meter.service';

describe('TenantUsageMeterService', () => {
  it('aggregates requests, bytes, and computeMs by tenantId and hourly UTC bucket', () => {
    const meter = new TenantUsageMeterService();
    const h1 = new Date('2026-12-20T10:15:00Z');
    const h1Later = new Date('2026-12-20T10:45:00Z');
    const h2 = new Date('2026-12-20T11:05:00Z');

    meter.record({ tenantId: 'acme', bytes: 500, computeMs: 12.5, timestamp: h1 });
    meter.record({ tenantId: 'acme', bytes: 700, computeMs: 7.5, timestamp: h1Later });
    meter.record({ tenantId: 'acme', bytes: 200, computeMs: 5, timestamp: h2 });
    meter.record({ tenantId: 'globex', bytes: 100, computeMs: 2, timestamp: h1 });

    expect(toHourlyBucket(h1)).toBe('2026-12-20T10:00:00Z');
    expect(meter.getUsage({ tenantId: 'acme' })).toEqual([
      {
        tenantId: 'acme',
        hourBucket: '2026-12-20T10:00:00Z',
        requests: 2,
        bytes: 1200,
        computeMs: 20,
      },
      {
        tenantId: 'acme',
        hourBucket: '2026-12-20T11:00:00Z',
        requests: 1,
        bytes: 200,
        computeMs: 5,
      },
    ]);
  });

  it('never throws on malformed events and tracks dropped count', () => {
    const meter = new TenantUsageMeterService();
    expect(meter.record({ tenantId: '' })).toBe(false);
    expect(
      meter.record({
        tenantId: 'acme',
        bytes: Number.NaN,
        computeMs: -5,
        timestamp: new Date('2026-12-20T10:00:00Z'),
      }),
    ).toBe(true);
    expect(meter.getDroppedCount()).toBe(1);
    expect(meter.getUsage({ tenantId: 'acme' })[0]).toMatchObject({
      requests: 1,
      bytes: 0,
      computeMs: 0,
    });
  });

  it('records asynchronously via recordNonBlocking without blocking caller', async () => {
    const meter = new TenantUsageMeterService();
    meter.recordNonBlocking({
      tenantId: 'async-org',
      bytes: 256,
      computeMs: 3.5,
      timestamp: new Date('2026-12-20T12:00:00Z'),
    });
    await Promise.resolve();
    expect(meter.getUsage({ tenantId: 'async-org' })[0]).toEqual({
      tenantId: 'async-org',
      hourBucket: '2026-12-20T12:00:00Z',
      requests: 1,
      bytes: 256,
      computeMs: 3.5,
    });
  });
});
