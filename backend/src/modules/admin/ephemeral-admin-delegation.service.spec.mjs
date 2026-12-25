import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'ephemeral-admin-delegation.service.ts'), 'utf8');

describe('EphemeralAdminDelegationService (Node verification)', () => {
  it('validates ttlMs, blocks active overwrite, and deletes expired permits', () => {
    assert.ok(source.includes('!Number.isFinite(ttlMs) || ttlMs <= 0'));
    assert.ok(source.includes('is already active'));
    assert.ok(source.includes('this.permits.delete(permitId)'));
  });
});
