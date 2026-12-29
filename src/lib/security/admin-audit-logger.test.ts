import { describe, expect, it } from 'vitest';
import { AdminAuditLogWriter, AUDIT_REDACTED } from './admin-audit-logger';

describe('AdminAuditLogWriter (#8527)', () => {
  it('writes frozen immutable audit entries and strips secrets/tokens', () => {
    const writer = new AdminAuditLogWriter();
    const entry = writer.record({
      actorId: 'admin-1',
      action: 'CONFIG_UPDATED',
      targetResource: 'system:oauth',
      diffSummary: { provider: 'github', clientSecret: 'super-secret', apiKey: 'sk-999' },
      timestamp: new Date('2026-12-26T00:00:00Z'),
    });

    expect(Object.isFrozen(entry)).toBe(true);
    expect(entry.actorId).toBe('admin-1');
    expect(entry.diffSummary.provider).toBe('github');
    expect(entry.diffSummary.clientSecret).toBe(AUDIT_REDACTED);
    expect(entry.diffSummary.apiKey).toBe(AUDIT_REDACTED);
    expect(writer.getEntries()).toHaveLength(1);
  });
});
