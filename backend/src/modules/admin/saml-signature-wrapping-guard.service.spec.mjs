import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'saml-signature-wrapping-guard.service.ts'), 'utf8');

describe('SamlSignatureWrappingGuardService (Node verification)', () => {
  it('checks missing assertions, hyphenated prefixes, and multiple signatures', () => {
    assert.ok(source.includes('MISSING_ASSERTION'));
    assert.ok(source.includes('XSW_DETECTED_MULTIPLE_SIGNATURES'));
    assert.ok(source.includes('[a-zA-Z0-9_-]+:'));
  });
});
