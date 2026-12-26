import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LabelPropagationClustersService } from './label-propagation-clusters.service.ts';

describe('LabelPropagationClustersService (GRAPH-ENG-17)', () => {
  it('converges disconnected cliques into distinct community labels', () => {
    const lpa = new LabelPropagationClustersService();
    const clusters = lpa.detect({
      a: ['b', 'c'],
      b: ['a', 'c'],
      c: ['a', 'b'],
      x: ['y'],
      y: ['x'],
    });
    assert.strictEqual(clusters.a, clusters.c);
    assert.strictEqual(clusters.x, clusters.y);
    assert.notStrictEqual(clusters.a, clusters.x);
  });
});
