/**
 * Damped PageRank Power-Iteration Solver [GRAPH-ENG-01]
 * Computes stationary authority scores over a directed collaboration graph.
 */
export class PagerankPowerIterService {
  public compute(adj: Record<string, string[]>, damping = 0.85, iterations = 25): Record<string, number> {
    const nodes = Object.keys(adj);
    const n = nodes.length;
    if (n === 0) return {};

    let scores: Record<string, number> = {};
    for (const u of nodes) scores[u] = 1 / n;

    for (let iter = 0; iter < iterations; iter++) {
      const next: Record<string, number> = {};
      for (const u of nodes) next[u] = (1 - damping) / n;

      for (const u of nodes) {
        const out = adj[u] ?? [];
        if (out.length === 0) {
          for (const v of nodes) next[v] += damping * (scores[u] / n);
        } else {
          const share = damping * (scores[u] / out.length);
          for (const v of out) {
            if (next[v] !== undefined) next[v] += share;
          }
        }
      }
      scores = next;
    }
    return scores;
  }
}
