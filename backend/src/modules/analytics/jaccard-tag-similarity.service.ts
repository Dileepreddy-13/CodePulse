/**
 * Jaccard Topic Similarity Calculator [ANALYTICS-ENG-13]
 * Computes set overlap similarity between repository topic tag sets.
 */
export class JaccardTagSimilarityService {
  public similarity(tagsA: ReadonlyArray<string>, tagsB: ReadonlyArray<string>): number {
    const a = new Set(tagsA.map((t) => t.toLowerCase()));
    const b = new Set(tagsB.map((t) => t.toLowerCase()));
    if (a.size === 0 && b.size === 0) return 1;
    let intersection = 0;
    for (const item of a) {
      if (b.has(item)) intersection += 1;
    }
    const union = a.size + b.size - intersection;
    return union === 0 ? 0 : Number((intersection / union).toFixed(4));
  }
}
