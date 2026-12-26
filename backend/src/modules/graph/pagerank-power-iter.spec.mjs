import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PagerankPowerIterService } from './pagerank-power-iter.service.ts';

describe('PagerankPowerIterService (GRAPH-ENG-01)', () => {
  it('assigns highest PageRank to central sink node', () => {
    const pr = new PagerankPowerIterService();
    const scores = pr.compute({ a: ['c'], b: ['c'], c: ['a'] });
    assert.ok(scores.c > scores.b);
  });
});
