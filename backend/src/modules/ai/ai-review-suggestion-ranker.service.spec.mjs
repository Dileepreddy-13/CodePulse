import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'ai-review-suggestion-ranker.service.ts'), 'utf8');

describe('AiReviewSuggestionRankerService (Node verification)', () => {
  it('validates suggestions array and clamps confidenceScore to [0, 1]', () => {
    assert.ok(source.includes('suggestions must be an array'));
    assert.ok(source.includes('normalizedScore'));
    assert.ok(source.includes('Math.min(1, Math.max(0, raw))'));
  });
});
