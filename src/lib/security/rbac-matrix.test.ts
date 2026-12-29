import { describe, expect, it } from 'vitest';
import { hasPermission, listRolePermissions } from './rbac-matrix';

describe('RBAC Permission Matrix (#8539)', () => {
  it('enforces role-based permissions accurately', () => {
    expect(hasPermission('user', 'profile:read')).toBe(true);
    expect(hasPermission('user', 'system:admin')).toBe(false);
    expect(hasPermission('moderator', 'content:moderate')).toBe(true);
    expect(hasPermission('moderator', 'org:manage_members')).toBe(false);
    expect(hasPermission('org_admin', 'org:settings_update')).toBe(true);
    expect(hasPermission('org_admin', 'dlq:replay')).toBe(false);
    expect(hasPermission('admin', 'dlq:replay')).toBe(true);
  });

  it('fails closed for unknown or missing roles', () => {
    expect(hasPermission('super_hacker', 'profile:read')).toBe(false);
    expect(hasPermission(null, 'profile:read')).toBe(false);
    expect(hasPermission(undefined, 'system:admin')).toBe(false);
    expect(listRolePermissions('unknown')).toEqual([]);
  });
});
