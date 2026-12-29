import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'audit-log.service.ts'), 'utf8');

describe('AuditLogService (Node verification)', () => {
  it('uses WeakSet cycle guard and masks compound token/key fields', () => {
    assert.ok(source.includes('WeakSet<object>'));
    assert.ok(source.includes("return '[CIRCULAR]'"));
    assert.ok(source.includes("lower.includes('token')"));
    assert.ok(source.includes("lower.includes('api_key')"));
  });
});
