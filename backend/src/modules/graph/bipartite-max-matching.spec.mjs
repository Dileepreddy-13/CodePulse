import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BipartiteMaxMatchingService } from './bipartite-max-matching.service.ts';

describe('BipartiteMaxMatchingService (GRAPH-ENG-13)', () => {
  it('finds maximum cardinality pairing via augmenting paths', () => {
    const matcher = new BipartiteMaxMatchingService();
    const pairing = matcher.maxMatching({
      m1: ['s1'],
      m2: ['s1', 's2'],
    });
    assert.deepStrictEqual(pairing, { m1: 's1', m2: 's2' });
  });
});
