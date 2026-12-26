import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { KruskalMstBuilderService } from './kruskal-mst-builder.service.ts';

describe('KruskalMstBuilderService (GRAPH-ENG-05)', () => {
  it('constructs minimum-weight spanning tree without cycles', () => {
    const mst = new KruskalMstBuilderService();
    const res = mst.buildMst([
      { u: 'a', v: 'b', weight: 1 },
      { u: 'b', v: 'c', weight: 2 },
      { u: 'a', v: 'c', weight: 5 },
    ]);
    assert.strictEqual(res.totalWeight, 3);
    assert.strictEqual(res.edges.length, 2);
  });
});
