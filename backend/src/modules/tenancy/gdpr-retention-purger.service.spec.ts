import { GdprRetentionPurger } from './gdpr-retention-purger.service';

describe('GdprRetentionPurger', () => {
  let purger: GdprRetentionPurger;

  beforeEach(() => {
    purger = new GdprRetentionPurger();
  });

  it('rejects blank tenantId, non-array records, and negative/NaN retentionDays', () => {
    expect(() => purger.purgeInactiveRecords('', [], 90)).toThrow();
    expect(() => purger.purgeInactiveRecords('t1', null as unknown as [], 90)).toThrow();
    expect(() => purger.purgeInactiveRecords('t1', [], -1)).toThrow();
    expect(() => purger.purgeInactiveRecords('t1', [], Number.NaN)).toThrow();
  });

  it('ignores NaN dataSizeMb without poisoning storageReclaimedMb', () => {
    const oldTs = Date.now() - 100 * 24 * 60 * 60 * 1000;
    const report = purger.purgeInactiveRecords('t1', [
      { id: '1', tenantId: 't1', lastActiveTimestamp: oldTs, dataSizeMb: 12.5 },
      { id: '2', tenantId: 't1', lastActiveTimestamp: oldTs, dataSizeMb: Number.NaN },
    ], 90);
    expect(report.recordsPurged).toBe(2);
    expect(report.storageReclaimedMb).toBe(12.5);
  });
});
