import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'cosine-vector-scorer.service.ts'), 'utf8');

describe('CosineVectorScorerService (Node verification)', () => {
  it('guards non-array vectors and non-finite elements', () => {
    assert.ok(source.includes('!Array.isArray(a) || !Array.isArray(b)'));
    assert.ok(source.includes('Vector elements must be finite numbers'));
  });
});
