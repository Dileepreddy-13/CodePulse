/**
 * BFS Bipartite Graph Verifier [GRAPH-ENG-04]
 * Checks whether an undirected graph can be 2-colored without odd cycles.
 */
export class BipartiteColorCheckerService {
  public isBipartite(adj: Record<string, string[]>): boolean {
    const color = new Map<string, number>();
    for (const start of Object.keys(adj)) {
      if (color.has(start)) continue;
      color.set(start, 0);
      const queue = [start];
      while (queue.length > 0) {
        const u = queue.shift()!;
        const c = color.get(u)!;
        for (const v of adj[u] ?? []) {
          if (!color.has(v)) {
            color.set(v, 1 - c);
            queue.push(v);
          } else if (color.get(v) === c) {
            return false;
          }
        }
      }
    }
    return true;
  }
}
