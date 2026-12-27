import { describe, expect, it } from 'vitest';
import {
  EntityPermissionError,
  EntityRecoveryError,
  RECOVERY_WINDOW_MS,
  SoftDeleteLifecycleManager,
} from './soft-delete-lifecycle';

describe('SoftDeleteLifecycleManager (#8556)', () => {
  it('soft-deletes with deletedAt + 30d purgeAfter and hides from standard lists', () => {
    const mgr = new SoftDeleteLifecycleManager();
    const t0 = new Date('2026-12-01T00:00:00Z');
    mgr.register({
      id: 'org-1',
      entityType: 'organization',
      name: 'Acme',
      slug: 'acme',
      ownerId: 'u-owner',
      now: t0,
    });
    mgr.register({
      id: 'guild-1',
      entityType: 'guild',
      name: 'TypeScript Knights',
      slug: 'ts-knights',
      ownerId: 'u-owner',
      now: t0,
    });

    const deleted = mgr.softDelete({
      entityType: 'organization',
      entityId: 'org-1',
      actorId: 'u-owner',
      reason: 'Consolidating workspaces',
      now: t0,
    });

    expect(deleted.deletedAt?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(deleted.purgeAfter?.getTime()).toBe(t0.getTime() + RECOVERY_WINDOW_MS);
    expect(mgr.getActiveById('organization', 'org-1')).toBeNull();
    expect(mgr.list()).toHaveLength(1);
    expect(mgr.list({ includeDeleted: true })).toHaveLength(2);
    expect(mgr.list({ onlyDeleted: true }).map((e) => e.id)).toEqual(['org-1']);
  });

  it('allows admin restore within the 30-day window and clears deletedAt', () => {
    const mgr = new SoftDeleteLifecycleManager();
    const t0 = new Date('2026-12-01T00:00:00Z');
    mgr.register({
      id: 'guild-1',
      entityType: 'guild',
      name: 'Rustaceans',
      slug: 'rustaceans',
      ownerId: 'u-owner',
      now: t0,
    });
    mgr.softDelete({
      entityType: 'guild',
      entityId: 'guild-1',
      actorId: 'u-owner',
      now: t0,
    });

    expect(() =>
      mgr.restore({
        entityType: 'guild',
        entityId: 'guild-1',
        actorId: 'u-owner',
        isAdmin: false,
        now: new Date(t0.getTime() + 1000),
      }),
    ).toThrow(EntityPermissionError);

    const restored = mgr.restore({
      entityType: 'guild',
      entityId: 'guild-1',
      actorId: 'u-admin',
      isAdmin: true,
      now: new Date(t0.getTime() + 5 * 24 * 60 * 60 * 1000),
    });

    expect(restored.deletedAt).toBeNull();
    expect(restored.purgeAfter).toBeNull();
    expect(mgr.getActiveById('guild', 'guild-1')).not.toBeNull();
  });

  it('rejects restore after recovery window expires and hard-purges expired rows', () => {
    const mgr = new SoftDeleteLifecycleManager();
    const t0 = new Date('2026-12-01T00:00:00Z');
    mgr.register({
      id: 'org-exp',
      entityType: 'organization',
      name: 'Old Org',
      slug: 'old-org',
      ownerId: 'u1',
      now: t0,
    });
    mgr.softDelete({
      entityType: 'organization',
      entityId: 'org-exp',
      actorId: 'u1',
      now: t0,
    });

    const after31Days = new Date(t0.getTime() + 31 * 24 * 60 * 60 * 1000);
    expect(() =>
      mgr.restore({
        entityType: 'organization',
        entityId: 'org-exp',
        actorId: 'admin',
        isAdmin: true,
        now: after31Days,
      }),
    ).toThrow(EntityRecoveryError);

    expect(mgr.purgeExpired('system', after31Days)).toBe(1);
    expect(mgr.list({ includeDeleted: true })).toHaveLength(0);
    expect(mgr.getAuditLog().map((a) => a.action)).toEqual([
      'SOFT_DELETE',
      'HARD_PURGE',
    ]);
  });
});
