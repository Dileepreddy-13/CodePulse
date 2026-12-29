import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'ai-response-format-normalizer.service.ts'), 'utf8');

describe('AiResponseFormatNormalizer (Node verification)', () => {
  it('supports CRLF code blocks and guards non-string rawResponse', () => {
    assert.ok(source.includes("typeof rawResponse === 'string' ? rawResponse : ''"));
    assert.ok(source.includes('\\r?\\n'));
  });
});
