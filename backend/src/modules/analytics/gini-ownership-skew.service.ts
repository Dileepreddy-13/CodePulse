/**
 * Gini Coefficient Knowledge Skew Calculator [ANALYTICS-ENG-05]
 * Measures commit/ownership inequality (0 = uniform, ~1 = single-author monopoly).
 */
export class GiniOwnershipSkewService {
  public computeGini(contributions: ReadonlyArray<number>): number {
    if (!Array.isArray(contributions)) return 0;
    const clean = contributions.filter((v) => Number.isFinite(v) && v >= 0).sort((a, b) => a - b);
    const n = clean.length;
    if (n === 0) return 0;
    const total = clean.reduce((a, b) => a + b, 0);
    if (total === 0) return 0;

    let weightedSum = 0;
    for (let i = 0; i < n; i++) {
      weightedSum += (2 * (i + 1) - n - 1) * clean[i];
    }
    return Number((weightedSum / (n * total)).toFixed(4));
  }
}
