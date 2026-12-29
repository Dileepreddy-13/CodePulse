/**
 * Signup Email Normalization & Disposable-Domain Guard (Issue #8507)
 */

import { z } from 'zod';

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
]);

export const SignupEmailSchema = z
  .string()
  .transform((val) => val.trim().toLowerCase())
  .pipe(z.string().email('Invalid email address format'))
  .refine((email) => {
    const domain = email.split('@')[1] ?? '';
    return !DISPOSABLE_DOMAINS.has(domain);
  }, 'Disposable email domains are not permitted');

export function normalizeAndValidateSignupEmail(raw: unknown): {
  ok: boolean;
  email?: string;
  error?: string;
} {
  const parsed = SignupEmailSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid email' };
  }
  return { ok: true, email: parsed.data };
}
