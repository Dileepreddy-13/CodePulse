import { describe, expect, it } from 'vitest';
import {
  GENERIC_FORGOT_PASSWORD_MESSAGE,
  handleForgotPasswordRequest,
} from './forgot-password-guard';

describe('handleForgotPasswordRequest (#8478)', () => {
  it('returns identical HTTP 200 message for known and unknown emails and 400 for invalid email', async () => {
    const knownUsers = new Set(['alice@example.com']);
    const sendFn = async (email: string) => {
      if (knownUsers.has(email)) {
        // dispatch reset
      }
    };

    const resKnown = await handleForgotPasswordRequest({ email: 'alice@example.com' }, sendFn);
    const resUnknown = await handleForgotPasswordRequest({ email: 'nobody@example.com' }, sendFn);

    expect(resKnown).toEqual({ status: 200, body: { message: GENERIC_FORGOT_PASSWORD_MESSAGE } });
    expect(resUnknown).toEqual(resKnown);

    const invalid = await handleForgotPasswordRequest({ email: 'not-an-email' }, sendFn);
    expect(invalid.status).toBe(400);
  });
});
