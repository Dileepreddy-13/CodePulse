import { EphemeralAdminDelegationService } from './ephemeral-admin-delegation.service';

describe('EphemeralAdminDelegationService', () => {
  let service: EphemeralAdminDelegationService;

  beforeEach(() => {
    service = new EphemeralAdminDelegationService();
  });

  it('rejects non-positive/NaN ttlMs and blank identifiers', () => {
    expect(() => service.grantEphemeralPermit('', 'u1', 'admin', 1000)).toThrow();
    expect(() => service.grantEphemeralPermit('p1', '', 'admin', 1000)).toThrow();
    expect(() => service.grantEphemeralPermit('p1', 'u1', '', 1000)).toThrow();
    expect(() => service.grantEphemeralPermit('p1', 'u1', 'admin', 0)).toThrow();
    expect(() => service.grantEphemeralPermit('p1', 'u1', 'admin', -100)).toThrow();
    expect(() => service.grantEphemeralPermit('p1', 'u1', 'admin', Number.NaN)).toThrow();
  });

  it('prevents overwriting active permits and prunes expired permits on validation', () => {
    const permit = service.grantEphemeralPermit('p1', 'u1', 'admin', 5000);
    expect(() => service.grantEphemeralPermit('p1', 'u2', 'admin', 5000)).toThrow('already active');

    expect(service.validatePermit('p1', permit.expiresAt - 10)).toBe(true);
    expect(service.validatePermit('p1', permit.expiresAt + 10)).toBe(false);
    expect(service.validatePermit('p1', permit.expiresAt - 10)).toBe(false);
  });
});
