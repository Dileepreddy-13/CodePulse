import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DijkstraWeightedPathService } from './dijkstra-weighted-path.service.ts';

describe('DijkstraWeightedPathService (GRAPH-ENG-02)', () => {
  it('finds optimal minimum-weight path over multi-hop graph', () => {
    const dijkstra = new DijkstraWeightedPathService();
    const res = dijkstra.shortestPath(
      {
        a: [{ to: 'b', weight: 2 }, { to: 'c', weight: 10 }],
        b: [{ to: 'c', weight: 3 }],
        c: [],
      },
      'a',
      'c',
    );
    assert.deepStrictEqual(res, { distance: 5, path: ['a', 'b', 'c'] });
  });
});
