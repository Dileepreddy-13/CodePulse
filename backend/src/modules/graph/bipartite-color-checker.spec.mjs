import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BipartiteColorCheckerService } from './bipartite-color-checker.service.ts';

describe('BipartiteColorCheckerService (GRAPH-ENG-04)', () => {
  it('accepts even cycles and rejects odd triangles', () => {
    const svc = new BipartiteColorCheckerService();
    assert.strictEqual(svc.isBipartite({ a: ['b'], b: ['a', 'c'], c: ['b'] }), true);
    assert.strictEqual(svc.isBipartite({ a: ['b', 'c'], b: ['a', 'c'], c: ['a', 'b'] }), false);
  });
});
