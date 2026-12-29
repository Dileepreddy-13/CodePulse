/**
 * Organization Member Invite Email & Duplicate Validator (Issue #8475)
 */

import { z } from 'zod';

const InviteEmailSchema = z.string().trim().toLowerCase().email('Invalid invite email');

export function validateOrgMemberInvite(
  rawEmail: unknown,
  existingMemberEmails: ReadonlyArray<string>,
): { valid: boolean; statusCode: 200 | 400 | 409; email?: string; error?: string } {
  const parsed = InviteEmailSchema.safeParse(rawEmail);
  if (!parsed.success) {
    return { valid: false, statusCode: 400, error: parsed.error.issues[0]?.message ?? 'Invalid email' };
  }

  const normalizedExisting = new Set(existingMemberEmails.map((e) => e.trim().toLowerCase()));
  if (normalizedExisting.has(parsed.data)) {
    return {
      valid: false,
      statusCode: 409,
      error: `User "${parsed.data}" is already an active organization member`,
    };
  }

  return { valid: true, statusCode: 200, email: parsed.data };
}
