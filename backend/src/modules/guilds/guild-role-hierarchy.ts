import { ForbiddenException } from '@nestjs/common';

export type GuildRole = 'owner' | 'admin' | 'moderator' | 'member';
export type GuildManagementAction = 'kick' | 'invite' | 'updateSettings';

const ROLE_RANK: Record<GuildRole, number> = {
  member: 1,
  moderator: 2,
  admin: 3,
  owner: 4,
};

const MIN_ROLE_FOR_ACTION: Record<GuildManagementAction, GuildRole> = {
  invite: 'moderator',
  kick: 'moderator',
  updateSettings: 'admin',
};

export function normalizeGuildRole(role?: string | null): GuildRole | null {
  if (!role) return null;
  const lower = role.trim().toLowerCase();
  if (
    lower === 'owner' ||
    lower === 'admin' ||
    lower === 'moderator' ||
    lower === 'member'
  ) {
    return lower;
  }
  return null;
}

/**
 * Pure predicate enforcing strict guild role hierarchy:
 * - Actor must meet the minimum role required for the action.
 * - When a target role is provided (e.g., kick / demote), actor rank MUST be
 *   strictly greater than target rank so lower roles can never modify equal or
 *   higher roles.
 */
export function canPerformGuildAction(
  actorRole: GuildRole,
  action: GuildManagementAction,
  targetRole?: GuildRole,
): boolean {
  const actorRank = ROLE_RANK[actorRole];
  const minRank = ROLE_RANK[MIN_ROLE_FOR_ACTION[action]];

  if (actorRank < minRank) {
    return false;
  }

  if (targetRole !== undefined) {
    return actorRank > ROLE_RANK[targetRole];
  }

  return true;
}

/**
 * Throws `ForbiddenException` if the actor lacks permission to perform the
 * guild management action against the optional target role.
 */
export function assertGuildActionAllowed(
  rawActorRole: string | null | undefined,
  action: GuildManagementAction,
  rawTargetRole?: string | null,
): void {
  const actorRole = normalizeGuildRole(rawActorRole);
  if (!actorRole) {
    throw new ForbiddenException('Unknown or missing guild actor role');
  }

  const targetRole =
    rawTargetRole !== undefined && rawTargetRole !== null
      ? normalizeGuildRole(rawTargetRole)
      : undefined;

  if (targetRole === null) {
    throw new ForbiddenException('Unknown target guild role');
  }

  if (!canPerformGuildAction(actorRole, action, targetRole)) {
    const targetSuffix = targetRole ? ` on target role "${targetRole}"` : '';
    throw new ForbiddenException(
      `Role "${actorRole}" is not permitted to perform "${action}"${targetSuffix}`,
    );
  }
}
