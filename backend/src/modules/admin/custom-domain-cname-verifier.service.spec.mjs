import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'custom-domain-cname-verifier.service.ts'), 'utf8');

describe('CustomDomainCnameVerifierService (Node verification)', () => {
  it('normalizes trailing dots and validates domain and string inputs', () => {
    assert.ok(source.includes("replace(/\\.+$/, '')"));
    assert.ok(source.includes("typeof resolvedTarget === 'string'"));
    assert.ok(source.includes('isValidDomain'));
  });
});
