import { TenantDataShredderService } from './tenant-data-shredder.service';

describe('TenantDataShredderService', () => {
  let service: TenantDataShredderService;

  beforeEach(() => {
    service = new TenantDataShredderService();
  });

  it('rejects blank tenantId and invalid/weak keyHex values', () => {
    const validKey = 'a'.repeat(64);
    expect(() => service.setTenantKey('', validKey)).toThrow();
    expect(() => service.setTenantKey('t1', 'not-hex')).toThrow();
    expect(() => service.setTenantKey('t1', 'abcd')).toThrow();
    expect(() => service.cryptographicShred('')).toThrow();
  });

  it('shreds valid tenant keys and returns non-empty proof once', () => {
    service.setTenantKey('t1', 'a'.repeat(64));
    const first = service.cryptographicShred('t1');
    const second = service.cryptographicShred('t1');
    expect(first.shredded).toBe(true);
    expect(first.proof.length).toBe(64);
    expect(second).toEqual({ shredded: false, proof: '' });
  });
});
