/**
 * DAG Critical-Path Latency Analyzer [GRAPH-ENG-14]
 * Computes the longest weighted execution path through a build/workflow DAG.
 */
export class DagLongestCriticalPathService {
  public longestPathDuration(
    durations: Record<string, number>,
    edges: Record<string, string[]>,
  ): number {
    const memo = new Map<string, number>();

    const dfs = (u: string): number => {
      if (memo.has(u)) return memo.get(u)!;
      let maxChild = 0;
      for (const v of edges[u] ?? []) {
        maxChild = Math.max(maxChild, dfs(v));
      }
      const total = (durations[u] ?? 0) + maxChild;
      memo.set(u, total);
      return total;
    };

    let overall = 0;
    for (const node of Object.keys(durations)) {
      overall = Math.max(overall, dfs(node));
    }
    return overall;
  }
}
