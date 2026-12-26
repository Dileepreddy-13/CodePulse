/**
 * Edmonds-Karp BFS Max-Flow Solver [GRAPH-ENG-19]
 * Computes maximum network flow from source to sink using shortest augmenting paths.
 */
export class EdmondsKarpMaxflowService {
  public maxFlow(
    capacities: Record<string, Record<string, number>>,
    source: string,
    sink: string,
  ): number {
    const residual = new Map<string, Map<string, number>>();
    for (const [u, edges] of Object.entries(capacities)) {
      if (!residual.has(u)) residual.set(u, new Map());
      for (const [v, cap] of Object.entries(edges)) {
        if (!residual.has(v)) residual.set(v, new Map());
        residual.get(u)!.set(v, (residual.get(u)!.get(v) ?? 0) + cap);
        if (!residual.get(v)!.has(u)) residual.get(v)!.set(u, 0);
      }
    }

    let totalFlow = 0;
    while (true) {
      const parent = new Map<string, string>();
      const queue = [source];
      const visited = new Set<string>([source]);

      while (queue.length > 0 && !visited.has(sink)) {
        const u = queue.shift()!;
        for (const [v, cap] of residual.get(u)?.entries() ?? []) {
          if (!visited.has(v) && cap > 0) {
            visited.add(v);
            parent.set(v, u);
            queue.push(v);
          }
        }
      }

      if (!visited.has(sink)) break;
      let bottleneck = Infinity;
      for (let v = sink; v !== source; v = parent.get(v)!) {
        const u = parent.get(v)!;
        bottleneck = Math.min(bottleneck, residual.get(u)!.get(v)!);
      }
      for (let v = sink; v !== source; v = parent.get(v)!) {
        const u = parent.get(v)!;
        residual.get(u)!.set(v, residual.get(u)!.get(v)! - bottleneck);
        residual.get(v)!.set(u, (residual.get(v)!.get(u) ?? 0) + bottleneck);
      }
      totalFlow += bottleneck;
    }
    return totalFlow;
  }
}
