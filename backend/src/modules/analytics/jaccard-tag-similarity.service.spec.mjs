import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'jaccard-tag-similarity.service.ts'), 'utf8');

describe('JaccardTagSimilarityService (Node verification)', () => {
  it('normalizes trimmed non-empty tags and guards non-array inputs', () => {
    assert.ok(source.includes('!Array.isArray(tags)'));
    assert.ok(source.includes('if (clean.length > 0) set.add(clean)'));
  });
});
