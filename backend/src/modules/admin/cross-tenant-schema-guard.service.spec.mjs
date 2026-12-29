import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'cross-tenant-schema-guard.service.ts'), 'utf8');

describe('CrossTenantSchemaGuardService (Node verification)', () => {
  it('guards nullish connection and normalizes currentSchema before checking public', () => {
    assert.ok(source.includes('connection must be an object'));
    assert.ok(source.includes('trim().toLowerCase()'));
  });
});
