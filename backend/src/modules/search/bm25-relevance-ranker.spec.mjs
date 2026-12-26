import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Bm25RelevanceRankerService } from './bm25-relevance-ranker.service.ts';

describe('Bm25RelevanceRankerService (SEARCH-IDX-01)', () => {
  it('ranks documents with higher term match density first', () => {
    const bm25 = new Bm25RelevanceRankerService();
    bm25.indexDocument('d1', 'nestjs prisma postgres backend api');
    bm25.indexDocument('d2', 'redis redis cache cluster');
    bm25.indexDocument('d3', 'react tailwind css');

    const hits = bm25.search('redis cache');
    assert.strictEqual(hits[0].docId, 'd2');
    assert.strictEqual(hits.length, 1);
  });
});
