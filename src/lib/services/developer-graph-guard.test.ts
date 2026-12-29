import { describe, expect, it } from 'vitest';
import { SafeDeveloperGraph } from './developer-graph-guard';

describe('SafeDeveloperGraph (#8547)', () => {
  it('detects cycles and terminates without infinite traversal', () => {
    const graph = new SafeDeveloperGraph();
    graph.addEdge('a', 'b');
    graph.addEdge('b', 'c');
    graph.addEdge('c', 'a');

    const result = graph.traverse('a', { maxDepth: 10 });
    expect(result.visited).toEqual(['a', 'b', 'c']);
    expect(result.cycleDetected).toBe(true);
    expect(result.cycleEdges).toEqual([{ from: 'c', to: 'a' }]);
  });

  it('respects configured maxDepth limit', () => {
    const graph = new SafeDeveloperGraph();
    graph.addEdge('n0', 'n1');
    graph.addEdge('n1', 'n2');
    graph.addEdge('n2', 'n3');

    const result = graph.traverse('n0', { maxDepth: 1 });
    expect(result.visited).toEqual(['n0', 'n1']);
    expect(result.depths).toEqual({ n0: 0, n1: 1 });
    expect(result.truncatedByDepth).toBe(true);
  });
});
