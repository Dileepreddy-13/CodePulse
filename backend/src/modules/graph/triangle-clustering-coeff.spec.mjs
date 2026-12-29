import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TriangleClusteringCoeffService } from './triangle-clustering-coeff.service.ts';

describe('TriangleClusteringCoeffService (GRAPH-ENG-15)', () => {
  it('returns 1.0 for a complete clique neighborhood and 0 for a star center', () => {
    const svc = new TriangleClusteringCoeffService();
    assert.strictEqual(
      svc.localCoefficient({ a: ['b', 'c'], b: ['a', 'c'], c: ['a', 'b'] }, 'a'),
      1,
    );
    assert.strictEqual(svc.localCoefficient({ a: ['b', 'c'], b: ['a'], c: ['a'] }, 'a'), 0);
  });
});
