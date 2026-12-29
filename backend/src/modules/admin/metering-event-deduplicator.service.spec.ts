import { MeteringEventDeduplicatorService } from './metering-event-deduplicator.service';

describe('MeteringEventDeduplicatorService', () => {
  let service: MeteringEventDeduplicatorService;

  beforeEach(() => {
    service = new MeteringEventDeduplicatorService();
  });

  it('scopes idempotency keys per tenantId', () => {
    const r1 = service.processUsageEvent({ idempotencyKey: 'k1', tenantId: 't1', units: 10 });
    const r2 = service.processUsageEvent({ idempotencyKey: 'k1', tenantId: 't2', units: 15 });
    const dup = service.processUsageEvent({ idempotencyKey: 'k1', tenantId: 't1', units: 10 });

    expect(r1).toEqual({ ingested: true, unitsApplied: 10 });
    expect(r2).toEqual({ ingested: true, unitsApplied: 15 });
    expect(dup).toEqual({ ingested: false, unitsApplied: 0 });
  });

  it('rejects invalid units and blank identifiers', () => {
    expect(() => service.processUsageEvent({ idempotencyKey: '', tenantId: 't1', units: 1 })).toThrow();
    expect(() => service.processUsageEvent({ idempotencyKey: 'k1', tenantId: '', units: 1 })).toThrow();
    expect(() => service.processUsageEvent({ idempotencyKey: 'k1', tenantId: 't1', units: -5 })).toThrow();
    expect(() => service.processUsageEvent({ idempotencyKey: 'k1', tenantId: 't1', units: Number.NaN })).toThrow();
  });
});
