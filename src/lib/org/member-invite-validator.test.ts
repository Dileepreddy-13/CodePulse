import { describe, expect, it } from 'vitest';
import { validateOrgMemberInvite } from './member-invite-validator';

describe('validateOrgMemberInvite (#8475)', () => {
  it('normalizes email, rejects invalid email with 400, and rejects existing members with 409', () => {
    expect(validateOrgMemberInvite('  NewUser@Example.COM ', ['alice@example.com'])).toEqual({
      valid: true,
      statusCode: 200,
      email: 'newuser@example.com',
    });
    expect(validateOrgMemberInvite('Alice@Example.com', ['alice@example.com']).statusCode).toBe(409);
    expect(validateOrgMemberInvite('invalid', []).statusCode).toBe(400);
  });
});
