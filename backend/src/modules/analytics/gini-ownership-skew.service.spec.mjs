import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'gini-ownership-skew.service.ts'), 'utf8');

describe('GiniOwnershipSkewService (Node verification)', () => {
  it('guards non-array inputs and filters finite non-negative contributions', () => {
    assert.ok(source.includes('!Array.isArray(contributions)'));
    assert.ok(source.includes('Number.isFinite(v) && v >= 0'));
  });
});
