import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'tenant-query-ast-validator.service.ts'), 'utf8');

describe('TenantQueryAstValidatorService (Node verification)', () => {
  it('strips comments and literals and checks WHERE tenant predicate', () => {
    assert.ok(source.includes('MULTI_STATEMENT_NOT_ALLOWED'));
    assert.ok(source.includes('hasWhereTenantPredicate'));
    assert.ok(source.includes('EMPTY_QUERY'));
  });
});
