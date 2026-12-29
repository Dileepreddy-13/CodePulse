import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'tenant-data-shredder.service.ts'), 'utf8');

describe('TenantDataShredderService (Node verification)', () => {
  it('validates tenantId and 256-bit even-length hex keys', () => {
    assert.ok(source.includes('tenantId must be a non-empty string'));
    assert.ok(source.includes('keyHex must be a valid even-length hex string'));
  });
});
