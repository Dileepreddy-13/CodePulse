import { describe, expect, it } from 'vitest';
import { validateCodeDiffPayloadSize } from './code-diff-limit';

describe('validateCodeDiffPayloadSize (#8482)', () => {
  it('allows under-limit payloads and rejects over-limit payloads with HTTP 413', () => {
    expect(validateCodeDiffPayloadSize('diff --git a/x b/x', 1024).statusCode).toBe(200);
    expect(validateCodeDiffPayloadSize('x'.repeat(200), 100).statusCode).toBe(413);
  });
});
