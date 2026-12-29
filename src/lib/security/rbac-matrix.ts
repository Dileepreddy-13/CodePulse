/**
 * Centralized RBAC Permission Matrix Helper (Issue #8539)
 *
 * Roles: `user`, `moderator`, `org_admin`, `admin`.
 * Fails closed (denies by default) for unknown/missing roles or permissions.
 */

export type AppRole = 'user' | 'moderator' | 'org_admin' | 'admin';

export type AppPermission =
  | 'profile:read'
  | 'profile:write_own'
  | 'content:moderate'
  | 'dispute:resolve'
  | 'org:manage_members'
  | 'org:settings_update'
  | 'system:admin'
  | 'audit:read'
  | 'dlq:replay';

const PERMISSION_MATRIX: Record<AppRole, ReadonlySet<AppPermission>> = {
  user: new Set<AppPermission>(['profile:read', 'profile:write_own']),
  moderator: new Set<AppPermission>([
    'profile:read',
    'profile:write_own',
    'content:moderate',
    'dispute:resolve',
  ]),
  org_admin: new Set<AppPermission>([
    'profile:read',
    'profile:write_own',
    'content:moderate',
    'org:manage_members',
    'org:settings_update',
    'audit:read',
  ]),
  admin: new Set<AppPermission>([
    'profile:read',
    'profile:write_own',
    'content:moderate',
    'dispute:resolve',
    'org:manage_members',
    'org:settings_update',
    'system:admin',
    'audit:read',
    'dlq:replay',
  ]),
};

export function normalizeAppRole(raw?: string | null): AppRole | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (lower in PERMISSION_MATRIX) {
    return lower as AppRole;
  }
  return null;
}

/**
 * Returns `true` only if `rawRole` is a recognized role granted `permission`.
 * Always fails closed (`false`) for unknown or missing roles.
 */
export function hasPermission(
  rawRole: string | null | undefined,
  permission: AppPermission,
): boolean {
  const role = normalizeAppRole(rawRole);
  if (!role) return false;
  return PERMISSION_MATRIX[role].has(permission);
}

export function listRolePermissions(rawRole: string | null | undefined): AppPermission[] {
  const role = normalizeAppRole(rawRole);
  if (!role) return [];
  return Array.from(PERMISSION_MATRIX[role]);
}
