/**
 * Compare API Distinct User IDs Validator (Issue #8479)
 */

export function validateDistinctCompareUsers(
  user1: string | null | undefined,
  user2: string | null | undefined,
): { valid: boolean; statusCode: 200 | 400; user1?: string; user2?: string; error?: string } {
  const u1 = user1?.trim();
  const u2 = user2?.trim();
  if (!u1 || !u2) {
    return { valid: false, statusCode: 400, error: 'Both user1 and user2 identifiers are required' };
  }
  if (u1.toLowerCase() === u2.toLowerCase()) {
    return { valid: false, statusCode: 400, error: 'Cannot compare a user with themselves' };
  }
  return { valid: true, statusCode: 200, user1: u1, user2: u2 };
}
