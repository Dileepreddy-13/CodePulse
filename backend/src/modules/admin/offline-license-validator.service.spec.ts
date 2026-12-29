import { OfflineLicenseValidatorService } from './offline-license-validator.service';

describe('OfflineLicenseValidatorService', () => {
  let service: OfflineLicenseValidatorService;

  beforeEach(() => {
    service = new OfflineLicenseValidatorService();
  });

  it('validates signed licenses and rejects NaN validUntil or invalid inputs', () => {
    const validUntil = 2000000;
    const sig = service.signLicense('t1', 'ENTERPRISE', 50, validUntil, 'secret');
    expect(
      service.validateLicense(
        { tenantId: 't1', tier: 'ENTERPRISE', maxSeats: 50, validUntil, signature: sig },
        'secret',
        1000000,
      ),
    ).toBe(true);

    expect(
      service.validateLicense(
        { tenantId: 't1', tier: 'ENTERPRISE', maxSeats: 50, validUntil: Number.NaN, signature: sig },
        'secret',
        1000000,
      ),
    ).toBe(false);
    expect(() => service.signLicense('t1', 'PRO', 0, validUntil, 'secret')).toThrow();
  });
});
