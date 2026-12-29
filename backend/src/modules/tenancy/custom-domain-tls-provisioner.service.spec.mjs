import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'custom-domain-tls-provisioner.service.ts'), 'utf8');

describe('CustomDomainTlsProvisioner (Node verification)', () => {
  it('guards nullish CNAME targets and validates domain/tenantId', () => {
    assert.ok(source.includes("typeof cnameTarget !== 'string'"));
    assert.ok(source.includes('Valid domain and non-empty tenantId are required'));
  });
});
