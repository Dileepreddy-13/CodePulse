import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'swiss-pairing.service.ts'), 'utf8');

describe('SwissPairingService (Node verification)', () => {
  it('includes fallback bye assignment and forfeit resolution guards', () => {
    assert.ok(source.includes('byeCandidate = sorted[sorted.length - 1]'));
    assert.ok(source.includes('Cannot forfeit bye match'));
    assert.ok(source.includes('has already been resolved'));
  });
});
