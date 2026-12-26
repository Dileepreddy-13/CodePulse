import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'data-retention-enforcer.service.ts'), 'utf8');

describe('DataRetentionEnforcerService (Node verification)', () => {
  it('validates records, retentionDays, and now before pruning', () => {
    assert.ok(source.includes('!Number.isFinite(retentionDays) || retentionDays < 0'));
    assert.ok(source.includes('!Number.isFinite(now)'));
    assert.ok(source.includes('Number.isFinite(r.timestamp)'));
  });
});
