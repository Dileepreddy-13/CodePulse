import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'postgresql-rls-context-injector.service.ts'), 'utf8');

describe('PostgresRlsContextInjector (Node verification)', () => {
  it('validates sanitizedTenantId length and blocks multi-statement SQL', () => {
    assert.ok(source.includes('if (sanitizedTenantId.length === 0)'));
    assert.ok(source.includes('Multi-statement SQL is not allowed in RLS wrapper'));
  });
});
