/**
 * K-Hop BFS Neighborhood Expander [GRAPH-ENG-11]
 * Discovers friends-of-friends within an exact hop radius with cycle protection.
 */
export class BfsHopNeighborhoodService {
  public withinHops(adj: Record<string, string[]>, start: string, maxHops: number): string[] {
    const visited = new Set<string>([start]);
    const queue: Array<{ node: string; depth: number }> = [{ node: start, depth: 0 }];
    const result: string[] = [];

    while (queue.length > 0) {
      const { node, depth } = queue.shift()!;
      if (depth > 0) result.push(node);
      if (depth >= maxHops) continue;
      for (const next of adj[node] ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push({ node: next, depth: depth + 1 });
        }
      }
    }
    return result.sort();
  }
}
