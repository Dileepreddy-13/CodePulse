/**
 * Kruskal Minimum Spanning Tree (MST) Builder [GRAPH-ENG-05]
 * Selects lowest-cost acyclic backbone edges connecting all cluster nodes.
 */
export interface WeightedEdge {
  u: string;
  v: string;
  weight: number;
}

export class KruskalMstBuilderService {
  public buildMst(edges: ReadonlyArray<WeightedEdge>): { totalWeight: number; edges: WeightedEdge[] } {
    const parent = new Map<string, string>();
    const find = (x: string): string => {
      if (!parent.has(x)) parent.set(x, x);
      const p = parent.get(x)!;
      if (p !== x) {
        const r = find(p);
        parent.set(x, r);
        return r;
      }
      return x;
    };

    const sorted = [...edges].sort((a, b) => a.weight - b.weight);
    const chosen: WeightedEdge[] = [];
    let totalWeight = 0;

    for (const e of sorted) {
      const ru = find(e.u);
      const rv = find(e.v);
      if (ru !== rv) {
        parent.set(ru, rv);
        chosen.push(e);
        totalWeight += e.weight;
      }
    }
    return { totalWeight, edges: chosen };
  }
}
