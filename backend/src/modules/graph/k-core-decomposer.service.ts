/**
 * K-Core Graph Decomposer [GRAPH-ENG-07]
 * Iteratively peels nodes with degree < K to extract cohesive core communities.
 */
export class KCoreDecomposerService {
  public extractKCore(adj: Record<string, string[]>, k: number): string[] {
    const active = new Map<string, Set<string>>();
    for (const [u, nbrs] of Object.entries(adj)) {
      active.set(u, new Set(nbrs));
    }

    let changed = true;
    while (changed) {
      changed = false;
      for (const [u, nbrs] of Array.from(active.entries())) {
        if (nbrs.size < k) {
          active.delete(u);
          for (const v of nbrs) {
            active.get(v)?.delete(u);
          }
          changed = true;
        }
      }
    }
    return Array.from(active.keys()).sort();
  }
}
