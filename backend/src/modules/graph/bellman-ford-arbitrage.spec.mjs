import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BellmanFordArbitrageService } from './bellman-ford-arbitrage.service.ts';

describe('BellmanFordArbitrageService (GRAPH-ENG-10)', () => {
  it('detects negative-weight cycles reachable from source', () => {
    const bf = new BellmanFordArbitrageService();
    assert.strictEqual(
      bf.hasNegativeCycle(
        ['a', 'b', 'c'],
        [
          { from: 'a', to: 'b', weight: 1 },
          { from: 'b', to: 'c', weight: -3 },
          { from: 'c', to: 'a', weight: 1 },
        ],
        'a',
      ),
      true,
    );
  });
});
