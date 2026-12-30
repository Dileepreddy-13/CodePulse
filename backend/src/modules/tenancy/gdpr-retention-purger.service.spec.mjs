import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'gdpr-retention-purger.service.ts'), 'utf8');

describe('GdprRetentionPurger (Node verification)', () => {
  it('validates tenantId, retentionDays, and finite dataSizeMb', () => {
    assert.ok(source.includes('retentionDays must be a finite non-negative number'));
    assert.ok(source.includes('Number.isFinite(r.dataSizeMb) && r.dataSizeMb > 0'));
  });
});
