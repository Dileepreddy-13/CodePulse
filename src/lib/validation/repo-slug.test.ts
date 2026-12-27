import { describe, expect, it } from 'vitest';
import { validateOwnerRepoSlug } from './repo-slug';

describe('validateOwnerRepoSlug (#8503)', () => {
  it('accepts valid owner/repo slugs and rejects malformed inputs with 400', () => {
    expect(validateOwnerRepoSlug('code-with-abhi-i5/CodePulse')).toEqual({
      valid: true,
      statusCode: 200,
      owner: 'code-with-abhi-i5',
      repo: 'CodePulse',
    });
    expect(validateOwnerRepoSlug('invalid').statusCode).toBe(400);
    expect(validateOwnerRepoSlug('owner/..').statusCode).toBe(400);
    expect(validateOwnerRepoSlug('-bad/repo').statusCode).toBe(400);
  });
});
