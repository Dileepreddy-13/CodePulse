/**
 * Asynchronous Label-Propagation Community Detector [GRAPH-ENG-17]
 * Iteratively adopts the most frequent neighbor community label until convergence.
 */
export class LabelPropagationClustersService {
  public detect(adj: Record<string, string[]>, maxIter = 10): Record<string, string> {
    const nodes = Object.keys(adj).sort();
    const labels: Record<string, string> = {};
    for (const u of nodes) labels[u] = u;

    for (let iter = 0; iter < maxIter; iter++) {
      let changed = false;
      for (const u of nodes) {
        const nbrs = adj[u] ?? [];
        if (nbrs.length === 0) continue;
        const counts = new Map<string, number>();
        for (const v of nbrs) {
          const lbl = labels[v] ?? v;
          counts.set(lbl, (counts.get(lbl) ?? 0) + 1);
        }
        let bestLbl = labels[u];
        let bestCount = -1;
        for (const [lbl, cnt] of Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
          if (cnt > bestCount) {
            bestCount = cnt;
            bestLbl = lbl;
          }
        }
        if (bestLbl !== labels[u]) {
          labels[u] = bestLbl;
          changed = true;
        }
      }
      if (!changed) break;
    }
    return labels;
  }
}
