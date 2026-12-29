/**
 * Dijkstra Shortest-Path Finder [GRAPH-ENG-02]
 * Computes minimum-cost paths over non-negative weighted directed graphs.
 */
export class DijkstraWeightedPathService {
  public shortestPath(
    adj: Record<string, Array<{ to: string; weight: number }>>,
    start: string,
    goal: string,
  ): { distance: number; path: string[] } | null {
    const dist = new Map<string, number>([[start, 0]]);
    const prev = new Map<string, string>();
    const unvisited = new Set<string>([start, ...Object.keys(adj)]);

    while (unvisited.size > 0) {
      let u: string | null = null;
      let best = Infinity;
      for (const node of unvisited) {
        const d = dist.get(node) ?? Infinity;
        if (d < best) {
          best = d;
          u = node;
        }
      }
      if (u === null || best === Infinity) break;
      unvisited.delete(u);
      if (u === goal) break;

      for (const edge of adj[u] ?? []) {
        const alt = best + edge.weight;
        if (alt < (dist.get(edge.to) ?? Infinity)) {
          dist.set(edge.to, alt);
          prev.set(edge.to, u);
        }
      }
    }

    const total = dist.get(goal);
    if (total === undefined) return null;
    const path: string[] = [];
    let cur: string | undefined = goal;
    while (cur !== undefined) {
      path.unshift(cur);
      cur = prev.get(cur);
    }
    return { distance: total, path };
  }
}
