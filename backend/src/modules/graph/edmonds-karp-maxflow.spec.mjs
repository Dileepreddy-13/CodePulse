import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EdmondsKarpMaxflowService } from './edmonds-karp-maxflow.service.ts';

describe('EdmondsKarpMaxflowService (GRAPH-ENG-19)', () => {
  it('computes exact max flow across multi-path capacity graph', () => {
    const ek = new EdmondsKarpMaxflowService();
    const flow = ek.maxFlow(
      {
        s: { a: 10, b: 5 },
        a: { t: 4, b: 15 },
        b: { t: 10 },
        t: {},
      },
      's',
      't',
    );
    assert.strictEqual(flow, 14);
  });
});
