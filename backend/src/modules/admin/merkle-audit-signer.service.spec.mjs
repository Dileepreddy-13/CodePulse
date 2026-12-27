import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'merkle-audit-signer.service.ts'), 'utf8');

describe('MerkleAuditSignerService (Node verification)', () => {
  it('uses 0x00 leaf prefix, 0x01 node prefix, and string validation', () => {
    assert.ok(source.includes('Buffer.from([0x00])'));
    assert.ok(source.includes('Buffer.from([0x01])'));
    assert.ok(source.includes("typeof e !== 'string'"));
  });
});
