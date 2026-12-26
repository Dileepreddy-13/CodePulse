import { RateLimitOverageLedgerService } from './rate-limit-overage-ledger.service';

describe('RateLimitOverageLedgerService', () => {
  let service: RateLimitOverageLedgerService;

  beforeEach(() => {
    service = new RateLimitOverageLedgerService();
  });

  it('rejects negative/NaN counts and invalid settlement rates without clearing overages', () => {
    expect(() => service.recordOverage('t1', -5)).toThrow();
    expect(() => service.recordOverage('t1', Number.NaN)).toThrow();

    expect(service.recordOverage('t1', 2000)).toBe(2000);
    expect(() => service.settleOverage('t1', -1)).toThrow();
    expect(() => service.settleOverage('t1', Number.NaN)).toThrow();

    expect(service.settleOverage('t1', 0.5)).toEqual({
      tenantId: 't1',
      overageRequests: 2000,
      costPerOverage: 0.5,
      settledAmountUsd: 1,
    });
  });
});
