import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BfsHopNeighborhoodService } from './bfs-hop-neighborhood.service.ts';

describe('BfsHopNeighborhoodService (GRAPH-ENG-11)', () => {
  it('returns nodes strictly within maxHops radius', () => {
    const bfs = new BfsHopNeighborhoodService();
    const res = bfs.withinHops({ a: ['b'], b: ['c'], c: ['d'], d: [] }, 'a', 2);
    assert.deepStrictEqual(res, ['b', 'c']);
  });
});
