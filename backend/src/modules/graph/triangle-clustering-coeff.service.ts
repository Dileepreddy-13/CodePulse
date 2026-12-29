/**
 * Local Clustering Coefficient Calculator [GRAPH-ENG-15]
 * Computes fraction of closed triangles among a node's neighbors.
 */
export class TriangleClusteringCoeffService {
  public localCoefficient(adj: Record<string, string[]>, node: string): number {
    const nbrs = Array.from(new Set(adj[node] ?? []));
    const k = nbrs.length;
    if (k < 2) return 0;

    let closedPairs = 0;
    for (let i = 0; i < k; i++) {
      const setI = new Set(adj[nbrs[i]] ?? []);
      for (let j = i + 1; j < k; j++) {
        if (setI.has(nbrs[j])) closedPairs += 1;
      }
    }
    return Number(((2 * closedPairs) / (k * (k - 1))).toFixed(4));
  }
}
