import { NotaryAuditHasherService } from './notary-audit-hasher.service';

describe('NotaryAuditHasherService', () => {
  let service: NotaryAuditHasherService;

  beforeEach(() => {
    service = new NotaryAuditHasherService();
  });

  it('rejects invalid payloads, NaN/negative timestamps, and non-monotonic timestamps', () => {
    expect(() => service.createReceipt('', 1000)).toThrow();
    expect(() => service.createReceipt('ok', Number.NaN)).toThrow();
    expect(() => service.createReceipt('ok', -5)).toThrow();

    const r1 = service.createReceipt('event-1', 2000);
    expect(r1.previousHash).toBe('GENESIS');
    expect(() => service.createReceipt('event-2', 1500)).toThrow('monotonically');

    const r2 = service.createReceipt('event-2', 2000);
    expect(r2.previousHash).toBe(r1.chainedDigest);
  });
});
