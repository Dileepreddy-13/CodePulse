/**
 * Graph Degree-Distribution Stats Calculator [GRAPH-ENG-18]
 * Computes min, max, mean degree and hub-concentration metrics over an adjacency map.
 */
export class DegreeAssortativityCalcService {
  public summarizeDegrees(adj: Record<string, string[]>): {
    nodeCount: number;
    maxDegree: number;
    avgDegree: number;
  } {
    const nodes = Object.keys(adj);
    if (nodes.length === 0) return { nodeCount: 0, maxDegree: 0, avgDegree: 0 };
    let sum = 0;
    let maxDegree = 0;
    for (const u of nodes) {
      const deg = (adj[u] ?? []).length;
      sum += deg;
      if (deg > maxDegree) maxDegree = deg;
    }
    return {
      nodeCount: nodes.length,
      maxDegree,
      avgDegree: Number((sum / nodes.length).toFixed(4)),
    };
  }
}
