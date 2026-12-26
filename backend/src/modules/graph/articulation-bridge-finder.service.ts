/**
 * Tarjan Bridge Finder [GRAPH-ENG-09]
 * Identifies cut-edges whose removal disconnects an undirected service graph.
 */
export class ArticulationBridgeFinderService {
  public findBridges(adj: Record<string, string[]>): Array<[string, string]> {
    let timer = 0;
    const tin = new Map<string, number>();
    const low = new Map<string, number>();
    const bridges: Array<[string, string]> = [];

    const dfs = (u: string, parent: string | null): void => {
      timer += 1;
      tin.set(u, timer);
      low.set(u, timer);

      for (const v of adj[u] ?? []) {
        if (v === parent) continue;
        if (tin.has(v)) {
          low.set(u, Math.min(low.get(u)!, tin.get(v)!));
        } else {
          dfs(v, u);
          low.set(u, Math.min(low.get(u)!, low.get(v)!));
          if (low.get(v)! > tin.get(u)!) {
            bridges.push([u, v].sort() as [string, string]);
          }
        }
      }
    };

    for (const node of Object.keys(adj)) {
      if (!tin.has(node)) dfs(node, null);
    }
    return bridges;
  }
}
