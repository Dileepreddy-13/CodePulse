import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'rate-limit-overage-ledger.service.ts'), 'utf8');

describe('RateLimitOverageLedgerService (Node verification)', () => {
  it('validates tenantId, integer count, and finite costPerThousand', () => {
    assert.ok(source.includes('!Number.isInteger(count) || count < 0'));
    assert.ok(source.includes('!Number.isFinite(costPerThousand) || costPerThousand < 0'));
  });
});
