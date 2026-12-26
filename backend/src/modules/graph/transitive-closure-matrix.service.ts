/**
 * Transitive Closure Reachability Builder [GRAPH-ENG-12]
 * Precomputes all-pairs reachability over small RBAC/dependency graphs.
 */
export class TransitiveClosureMatrixService {
  public computeReachability(nodes: string[], edges: Array<[string, string]>): Record<string, Set<string>> {
    const reach: Record<string, Set<string>> = {};
    for (const u of nodes) reach[u] = new Set([u]);
    for (const [u, v] of edges) {
      reach[u]?.add(v);
    }

    for (const k of nodes) {
      for (const i of nodes) {
        if (reach[i].has(k)) {
          for (const j of nodes) {
            if (reach[k].has(j)) reach[i].add(j);
          }
        }
      }
    }
    return reach;
  }
}
