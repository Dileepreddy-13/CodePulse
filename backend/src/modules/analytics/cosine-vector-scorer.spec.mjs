import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CosineVectorScorerService } from './cosine-vector-scorer.service.ts';

describe('CosineVectorScorerService (ANALYTICS-ENG-14)', () => {
  it('returns 1 for collinear vectors and 0 for orthogonal vectors', () => {
    const scorer = new CosineVectorScorerService();
    assert.strictEqual(scorer.cosineSimilarity([1, 2, 3], [2, 4, 6]), 1);
    assert.strictEqual(scorer.cosineSimilarity([1, 0], [0, 1]), 0);
  });
});
