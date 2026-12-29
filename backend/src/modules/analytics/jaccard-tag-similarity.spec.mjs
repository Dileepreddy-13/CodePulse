import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JaccardTagSimilarityService } from './jaccard-tag-similarity.service.ts';

describe('JaccardTagSimilarityService (ANALYTICS-ENG-13)', () => {
  it('computes case-insensitive Jaccard set similarity', () => {
    const svc = new JaccardTagSimilarityService();
    assert.strictEqual(svc.similarity(['ts', 'nestjs'], ['TS', 'prisma', 'redis']), 0.25);
  });
});
