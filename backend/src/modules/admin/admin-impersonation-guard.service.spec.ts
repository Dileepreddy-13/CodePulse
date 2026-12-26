import { AdminImpersonationGuardService } from './admin-impersonation-guard.service';

describe('AdminImpersonationGuardService', () => {
  let service: AdminImpersonationGuardService;

  beforeEach(() => {
    service = new AdminImpersonationGuardService();
  });

  it('rejects self-impersonation, invalid ttlMs, and active session overwrites', () => {
    expect(() => service.startImpersonation('s1', 'admin-1', 'admin-1')).toThrow('impersonate themselves');
    expect(() => service.startImpersonation('s1', 'admin-1', 'user-2', 0)).toThrow('positive finite');
    expect(() => service.startImpersonation('s1', 'admin-1', 'user-2', Number.NaN)).toThrow('positive finite');

    service.startImpersonation('s1', 'admin-1', 'user-2', 60000);
    expect(() => service.startImpersonation('s1', 'admin-1', 'user-3', 60000)).toThrow('already active');
  });

  it('revokes sessions immediately', () => {
    service.startImpersonation('s2', 'admin-1', 'user-2', 60000);
    expect(service.validateSession('s2')).toBe(true);
    expect(service.revokeImpersonation('s2')).toBe(true);
    expect(service.validateSession('s2')).toBe(false);
  });
});
