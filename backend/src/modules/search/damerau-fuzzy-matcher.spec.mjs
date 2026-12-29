import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DamerauFuzzyMatcherService } from './damerau-fuzzy-matcher.service.ts';

describe('DamerauFuzzyMatcherService (SEARCH-IDX-03)', () => {
  it('treats adjacent transposition as a single edit', () => {
    const fuzzy = new DamerauFuzzyMatcherService();
    assert.strictEqual(fuzzy.editDistance('prisma', 'pirsma'), 1);
    assert.strictEqual(fuzzy.editDistance('nestjs', 'nestjs'), 0);
  });
});
