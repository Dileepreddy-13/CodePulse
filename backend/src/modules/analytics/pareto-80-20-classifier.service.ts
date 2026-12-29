/**
 * Pareto ABC-Tier Classifier [ANALYTICS-ENG-16]
 * Classifies items into A (top 80% cumulative value), B (next 15%), and C (tail 5%).
 */
export class Pareto8020ClassifierService {
  public classify(items: ReadonlyArray<{ id: string; value: number }>): Record<string, 'A' | 'B' | 'C'> {
    const sorted = [...items].sort((a, b) => b.value - a.value);
    const total = sorted.reduce((acc, i) => acc + Math.max(0, i.value), 0);
    const out: Record<string, 'A' | 'B' | 'C'> = {};
    if (total === 0) {
      for (const i of sorted) out[i.id] = 'C';
      return out;
    }

    let cumulative = 0;
    for (const item of sorted) {
      const prevRatio = cumulative / total;
      cumulative += Math.max(0, item.value);
      out[item.id] = prevRatio < 0.8 ? 'A' : prevRatio < 0.95 ? 'B' : 'C';
    }
    return out;
  }
}
