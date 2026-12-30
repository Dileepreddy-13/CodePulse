/**
 * Jaccard Topic Similarity Calculator [ANALYTICS-ENG-13]
 * Computes set overlap similarity between repository topic tag sets.
 */
export class JaccardTagSimilarityService {
  public similarity(tagsA: ReadonlyArray<string>, tagsB: ReadonlyArray<string>): number {
    const normalize = (tags: ReadonlyArray<string>): Set<string> => {
      if (!Array.isArray(tags)) return new Set();
      const set = new Set<string>();
      for (const t of tags) {
        if (typeof t === 'string') {
          const clean = t.trim().toLowerCase();
          if (clean.length > 0) set.add(clean);
        }
      }
      return set;
    };

    const a = normalize(tagsA);
    const b = normalize(tagsB);
    if (a.size === 0 && b.size === 0) return 1;
    let intersection = 0;
    for (const item of a) {
      if (b.has(item)) intersection += 1;
    }
    const union = a.size + b.size - intersection;
    return union === 0 ? 0 : Number((intersection / union).toFixed(4));
  }
}
