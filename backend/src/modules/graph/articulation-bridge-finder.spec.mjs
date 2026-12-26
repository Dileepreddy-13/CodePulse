import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ArticulationBridgeFinderService } from './articulation-bridge-finder.service.ts';

describe('ArticulationBridgeFinderService (GRAPH-ENG-09)', () => {
  it('identifies single-point-of-failure cut edges while ignoring cycles', () => {
    const finder = new ArticulationBridgeFinderService();
    const bridges = finder.findBridges({
      a: ['b', 'c'],
      b: ['a', 'c'],
      c: ['a', 'b', 'd'],
      d: ['c'],
    });
    assert.deepStrictEqual(bridges, [['c', 'd']]);
  });
});
