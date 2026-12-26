import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JaccardNeighborOverlapService } from './jaccard-neighbor-overlap.service.ts';

describe('JaccardNeighborOverlapService (GRAPH-ENG-20)', () => {
  it('measures structural overlap between vertices sharing neighbors', () => {
    const svc = new JaccardNeighborOverlapService();
    const sim = svc.structuralSimilarity({ u: ['a', 'b'], v: ['b', 'c'] }, 'u', 'v');
    assert.strictEqual(sim, 0.3333);
  });
});
