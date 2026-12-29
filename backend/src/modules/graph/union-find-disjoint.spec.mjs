import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { UnionFindDisjointService } from './union-find-disjoint.service.ts';

describe('UnionFindDisjointService (GRAPH-ENG-03)', () => {
  it('merges transitive components and detects connectivity in near O(1)', () => {
    const uf = new UnionFindDisjointService();
    uf.union('u1', 'u2');
    uf.union('u2', 'u3');
    assert.strictEqual(uf.connected('u1', 'u3'), true);
    assert.strictEqual(uf.connected('u1', 'u4'), false);
  });
});
