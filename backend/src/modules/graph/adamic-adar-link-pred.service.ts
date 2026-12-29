/**
 * Adamic-Adar Common-Neighbor Link Predictor [GRAPH-ENG-06]
 * Scores potential collaboration edges by weighting rare shared neighbors higher.
 */
export class AdamicAdarLinkPredService {
  public score(adj: Record<string, string[]>, u: string, v: string): number {
    const nu = new Set(adj[u] ?? []);
    const nv = new Set(adj[v] ?? []);
    let sum = 0;
    for (const w of nu) {
      if (nv.has(w)) {
        const deg = (adj[w] ?? []).length;
        if (deg > 1) sum += 1 / Math.log(deg);
      }
    }
    return Number(sum.toFixed(6));
  }
}
