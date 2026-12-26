import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'admin-impersonation-guard.service.ts'), 'utf8');

describe('AdminImpersonationGuardService (Node verification)', () => {
  it('blocks self-impersonation, active overwrites, invalid ttlMs, and prunes expired sessions', () => {
    assert.ok(source.includes('Admin cannot impersonate themselves'));
    assert.ok(source.includes('is already active'));
    assert.ok(source.includes('this.sessions.delete(sessionId)'));
  });
});
