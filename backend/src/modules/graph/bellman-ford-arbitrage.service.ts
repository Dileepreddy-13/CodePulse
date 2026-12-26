/**
 * Bellman-Ford Shortest Path & Negative-Cycle Detector [GRAPH-ENG-10]
 * Detects negative-weight cycles in signed edge graphs (e.g. token/bounty loops).
 */
export interface DirectedWeightedEdge {
  from: string;
  to: string;
  weight: number;
}

export class BellmanFordArbitrageService {
  public hasNegativeCycle(nodes: string[], edges: DirectedWeightedEdge[], source: string): boolean {
    const dist = new Map<string, number>();
    for (const n of nodes) dist.set(n, Infinity);
    dist.set(source, 0);

    for (let i = 0; i < nodes.length - 1; i++) {
      for (const e of edges) {
        const d = dist.get(e.from) ?? Infinity;
        if (d !== Infinity && d + e.weight < (dist.get(e.to) ?? Infinity)) {
          dist.set(e.to, d + e.weight);
        }
      }
    }

    for (const e of edges) {
      const d = dist.get(e.from) ?? Infinity;
      if (d !== Infinity && d + e.weight < (dist.get(e.to) ?? Infinity)) {
        return true;
      }
    }
    return false;
  }
}
