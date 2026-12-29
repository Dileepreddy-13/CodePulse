import { describe, expect, it } from 'vitest';
import {
  SAFE_GENERIC_ERROR_MESSAGE,
  sanitizeBoundaryErrorMessage,
} from './error-sanitizer';

describe('sanitizeBoundaryErrorMessage (#8500)', () => {
  it('strips stack traces and internal file paths while keeping safe user messages', () => {
    expect(sanitizeBoundaryErrorMessage(new Error('Rate limit exceeded'))).toBe('Rate limit exceeded');
    expect(
      sanitizeBoundaryErrorMessage(new Error('ENOENT at C:\\Users\\admin\\secret.ts:12')),
    ).toBe(SAFE_GENERIC_ERROR_MESSAGE);
    expect(
      sanitizeBoundaryErrorMessage(new Error('Crash\n    at handler (/app/src/route.ts:5:2)')),
    ).toBe(SAFE_GENERIC_ERROR_MESSAGE);
  });
});
