import { describe, expect, it } from 'vitest';
import { validateResetPassword } from './reset-password-strength';

describe('validateResetPassword (#8491)', () => {
  it('accepts strong passwords and returns 400 with failed rules for weak passwords', () => {
    expect(validateResetPassword('Str0ng!Pass')).toEqual({
      valid: true,
      statusCode: 200,
      errors: [],
    });

    const weak = validateResetPassword('weak');
    expect(weak.valid).toBe(false);
    expect(weak.statusCode).toBe(400);
    expect(weak.errors.length).toBeGreaterThanOrEqual(3);
  });
});
