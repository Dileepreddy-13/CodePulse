import { DataRetentionEnforcerService } from './data-retention-enforcer.service';

describe('DataRetentionEnforcerService', () => {
  let service: DataRetentionEnforcerService;

  beforeEach(() => {
    service = new DataRetentionEnforcerService();
  });

  it('rejects NaN or negative retentionDays and non-finite now', () => {
    const records = [{ id: '1', timestamp: 1000 }];
    expect(() => service.pruneExpiredRecords(records, Number.NaN, 2000)).toThrow();
    expect(() => service.pruneExpiredRecords(records, -1, 2000)).toThrow();
    expect(() => service.pruneExpiredRecords(records, 7, Number.NaN)).toThrow();
  });

  it('retains records within the retention window and prunes older or invalid records', () => {
    const now = 10 * 86400000;
    const records = [
      { id: 'old', timestamp: 1 * 86400000 },
      { id: 'fresh', timestamp: 8 * 86400000 },
    ];
    const res = service.pruneExpiredRecords(records, 5, now);
    expect(res.prunedCount).toBe(1);
    expect(res.retained.map((r) => r.id)).toEqual(['fresh']);
  });
});
