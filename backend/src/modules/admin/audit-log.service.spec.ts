import { AuditLogService } from './audit-log.service';

describe('AuditLogService', () => {
  let service: AuditLogService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      auditLog: {
        create: jest.fn(async ({ data }) => ({ id: 'log-1', ...data, createdAt: new Date() })),
      },
    };
    service = new AuditLogService(mockPrisma);
  });

  it('handles circular metadata without stack overflow and redacts compound token/key names', async () => {
    const meta: Record<string, unknown> = {
      oauth_token: 'tok-123',
      api_key: 'key-456',
      safe: 'visible',
    };
    meta.self = meta;

    await service.logAction('user-1', 'LOGIN', 'AUTH', 'user-1', meta);
    const saved = mockPrisma.auditLog.create.mock.calls[0][0].data.metadata;
    expect(saved.oauth_token).toBe('[REDACTED]');
    expect(saved.api_key).toBe('[REDACTED]');
    expect(saved.safe).toBe('visible');
    expect(saved.self).toBe('[CIRCULAR]');
  });
});
