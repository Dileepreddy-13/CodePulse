/**
 * Cycle-Safe & Depth-Bounded Developer Graph Traversal (Issue #8547)
 */

export interface GraphEdge {
  from: string;
  to: string;
  weight?: number;
}

export interface TraversalOptions {
  maxDepth?: number;
  maxVisited?: number;
}

export interface TraversalResult {
  visited: string[];
  depths: Record<string, number>;
  cycleDetected: boolean;
  cycleEdges: Array<{ from: string; to: string }>;
  truncatedByDepth: boolean;
}

export class SafeDeveloperGraph {
  private readonly adjacency = new Map<string, string[]>();

  addEdge(from: string, to: string): void {
    const src = from.trim();
    const dst = to.trim();
    if (!src || !dst) return;
    let list = this.adjacency.get(src);
    if (!list) {
      list = [];
      this.adjacency.set(src, list);
    }
    if (!list.includes(dst)) {
      list.push(dst);
    }
  }

  /**
   * Performs cycle-safe BFS traversal starting at `startId`, respecting `maxDepth`
   * and recording any back-edges / cycle encounters without looping infinitely.
   */
  traverse(startId: string, options: TraversalOptions = {}): TraversalResult {
    const maxDepth = Math.max(0, Math.floor(options.maxDepth ?? 4));
    const maxVisited = Math.max(1, Math.floor(options.maxVisited ?? 1_000));

    const visitedSet = new Set<string>();
    const visited: string[] = [];
    const depths: Record<string, number> = {};
    const cycleEdges: Array<{ from: string; to: string }> = [];
    let truncatedByDepth = false;

    const queue: Array<{ id: string; depth: number }> = [{ id: startId, depth: 0 }];
    visitedSet.add(startId);
    depths[startId] = 0;

    while (queue.length > 0 && visited.length < maxVisited) {
      const current = queue.shift()!;
      visited.push(current.id);

      const neighbors = this.adjacency.get(current.id) ?? [];
      for (const next of neighbors) {
        if (visitedSet.has(next)) {
          cycleEdges.push({ from: current.id, to: next });
          continue;
        }
        if (current.depth + 1 > maxDepth) {
          truncatedByDepth = true;
          continue;
        }
        visitedSet.add(next);
        depths[next] = current.depth + 1;
        queue.push({ id: next, depth: current.depth + 1 });
      }
    }

    return {
      visited,
      depths,
      cycleDetected: cycleEdges.length > 0,
      cycleEdges,
      truncatedByDepth,
    };
  }
}
