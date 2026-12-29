import { ForbiddenException } from '@nestjs/common';
import {
  assertGuildActionAllowed,
  canPerformGuildAction,
  GuildRole,
} from './guild-role-hierarchy';

const ROLES: GuildRole[] = ['owner', 'admin', 'moderator', 'member'];
const RANK: Record<GuildRole, number> = {
  member: 1,
  moderator: 2,
  admin: 3,
  owner: 4,
};

describe('Guild role hierarchy', () => {
  it('enforces full kick matrix: actor must be >= moderator and strictly outrank target', () => {
    for (const actor of ROLES) {
      for (const target of ROLES) {
        const expected = RANK[actor] >= RANK.moderator && RANK[actor] > RANK[target];
        expect(canPerformGuildAction(actor, 'kick', target)).toBe(expected);
      }
    }
  });

  it('enforces invite permissions (moderator and above)', () => {
    expect(canPerformGuildAction('owner', 'invite')).toBe(true);
    expect(canPerformGuildAction('admin', 'invite')).toBe(true);
    expect(canPerformGuildAction('moderator', 'invite')).toBe(true);
    expect(canPerformGuildAction('member', 'invite')).toBe(false);
  });

  it('enforces updateSettings permissions (admin and above)', () => {
    expect(canPerformGuildAction('owner', 'updateSettings')).toBe(true);
    expect(canPerformGuildAction('admin', 'updateSettings')).toBe(true);
    expect(canPerformGuildAction('moderator', 'updateSettings')).toBe(false);
    expect(canPerformGuildAction('member', 'updateSettings')).toBe(false);
  });

  it('throws ForbiddenException on equal/higher target modification or unknown role', () => {
    expect(() => assertGuildActionAllowed('ADMIN', 'kick', 'OWNER')).toThrow(
      ForbiddenException,
    );
    expect(() => assertGuildActionAllowed('ADMIN', 'kick', 'ADMIN')).toThrow(
      ForbiddenException,
    );
    expect(() => assertGuildActionAllowed('unknown', 'invite')).toThrow(
      ForbiddenException,
    );
    expect(() => assertGuildActionAllowed('OWNER', 'kick', 'ADMIN')).not.toThrow();
  });
});
