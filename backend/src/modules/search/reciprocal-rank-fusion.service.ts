/**
 * Reciprocal Rank Fusion (RRF) Hybrid Blender [SEARCH-IDX-06]
 * Combines lexical (BM25) and semantic (vector) ranked lists via 1 / (k + rank).
 */
export class ReciprocalRankFusionService {
  public fuse(rankedLists: ReadonlyArray<ReadonlyArray<string>>, k = 60): Array<{ id: string; score: number }> {
    const scores = new Map<string, number>();
    for (const list of rankedLists) {
      for (let rank = 0; rank < list.length; rank++) {
        const id = list[rank];
        scores.set(id, (scores.get(id) ?? 0) + 1 / (k + rank + 1));
      }
    }
    return Array.from(scores.entries())
      .map(([id, score]) => ({ id, score: Number(score.toFixed(6)) }))
      .sort((a, b) => b.score - a.score);
  }
}
