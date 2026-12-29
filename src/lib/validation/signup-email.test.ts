import { describe, expect, it } from 'vitest';
import { normalizeAndValidateSignupEmail } from './signup-email';

describe('Signup Email Validation (#8507)', () => {
  it('trims and lowercases valid emails and rejects invalid or disposable domains', () => {
    expect(normalizeAndValidateSignupEmail('  Alice@Example.COM ')).toEqual({
      ok: true,
      email: 'alice@example.com',
    });
    expect(normalizeAndValidateSignupEmail('bad-email').ok).toBe(false);
    expect(normalizeAndValidateSignupEmail('test@mailinator.com').ok).toBe(false);
  });
});
