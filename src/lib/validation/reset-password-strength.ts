/**
 * Reset-Password Strength Zod Schema (Issue #8491)
 */

import { z } from 'zod';

export const ResetPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export function validateResetPassword(password: unknown): {
  valid: boolean;
  statusCode: 200 | 400;
  errors: string[];
} {
  const parsed = ResetPasswordSchema.safeParse(password);
  if (!parsed.success) {
    return {
      valid: false,
      statusCode: 400,
      errors: parsed.error.issues.map((i) => i.message),
    };
  }
  return { valid: true, statusCode: 200, errors: [] };
}
