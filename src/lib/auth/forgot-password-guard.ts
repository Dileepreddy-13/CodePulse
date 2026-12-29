/**
 * Anti-Enumeration Forgot-Password Handler Helper (Issue #8478)
 */

import { z } from 'zod';

const ForgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email address'),
});

export const GENERIC_FORGOT_PASSWORD_MESSAGE =
  'If an account with that email exists, a password reset link has been sent.';

export async function handleForgotPasswordRequest(
  rawBody: unknown,
  sendResetIfExists: (email: string) => Promise<void>,
): Promise<{ status: 200 | 400; body: { message?: string; error?: string } }> {
  const parsed = ForgotPasswordSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: { error: parsed.error.issues[0]?.message ?? 'Invalid email' },
    };
  }

  await sendResetIfExists(parsed.data.email);
  return {
    status: 200,
    body: { message: GENERIC_FORGOT_PASSWORD_MESSAGE },
  };
}
