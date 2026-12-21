import { SessionRevocationService } from './session-revocation.service';

describe('SessionRevocationService', () => {
  it('revokes all sessions for the user and writes a security audit event', async () => {
    const sessionStore = {
      revokeAllForUser: jest.fn().mockResolvedValue(4),
    };
    const auditSink = {
      record: jest.fn().mockResolvedValue(undefined),
    };

    const service = new SessionRevocationService(sessionStore, auditSink);
    const now = new Date('2026-12-20T16:00:00Z');
    const result = await service.revokeAllSessions('user-42', 'compromised_device', now);

    expect(sessionStore.revokeAllForUser).toHaveBeenCalledWith('user-42', now);
    expect(auditSink.record).toHaveBeenCalledWith({
      eventType: 'GLOBAL_SIGN_OUT',
      userId: 'user-42',
      revokedCount: 4,
      reason: 'compromised_device',
      timestamp: now,
    });
    expect(result).toEqual({
      userId: 'user-42',
      revokedSessions: 4,
      revokedAt: '2026-12-20T16:00:00.000Z',
      auditLogged: true,
    });
  });

  it('marks tokens issued before or at revocation time as revoked', async () => {
    const service = new SessionRevocationService();
    const now = new Date('2026-12-20T16:00:00Z');

    await service.revokeAllSessions('user-42', 'global_sign_out', now);

    expect(service.isTokenRevoked('user-42', now.getTime() - 1000)).toBe(true);
    expect(service.isTokenRevoked('user-42', now.getTime())).toBe(true);
    expect(service.isTokenRevoked('user-42', now.getTime() + 1000)).toBe(false);
    expect(service.isTokenRevoked('other-user', now.getTime() - 1000)).toBe(false);
    expect(service.getRecordedAuditEvents()).toHaveLength(1);
  });

  it('rejects empty userId', async () => {
    const service = new SessionRevocationService();
    await expect(service.revokeAllSessions('   ')).rejects.toThrow(
      'Authenticated userId is required',
    );
  });
});
