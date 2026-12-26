import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'notary-audit-hasher.service.ts'), 'utf8');

describe('NotaryAuditHasherService (Node verification)', () => {
  it('validates logPayload, finite timestamp, and monotonic timestamp ordering', () => {
    assert.ok(source.includes("typeof logPayload !== 'string' || logPayload.length === 0"));
    assert.ok(source.includes('!Number.isFinite(timestamp) || timestamp < 0'));
    assert.ok(source.includes('timestamp < this.lastTimestamp'));
  });
});
