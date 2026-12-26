/**
 * Graph Neighborhood Jaccard Overlap Engine [GRAPH-ENG-20]
 * Computes structural similarity between two graph vertices from shared neighbors.
 */
export class JaccardNeighborOverlapService {
  public structuralSimilarity(adj: Record<string, string[]>, u: string, v: string): number {
    const nu = new Set(adj[u] ?? []);
    const nv = new Set(adj[v] ?? []);
    if (nu.size === 0 && nv.size === 0) return 0;
    let common = 0;
    for (const w of nu) {
      if (nv.has(w)) common += 1;
    }
    const union = nu.size + nv.size - common;
    return union === 0 ? 0 : Number((common / union).toFixed(4));
  }
}
