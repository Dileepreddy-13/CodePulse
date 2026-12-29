/**
 * Wilson Score Lower-Bound Ranker [ANALYTICS-ENG-19]
 * Balances positive ratio against sample size to rank items with few votes fairly.
 */
export class WilsonConfidenceRankerService {
  public lowerBound(positives: number, total: number, z = 1.96): number {
    if (total <= 0) return 0;
    const p = positives / total;
    const z2 = z * z;
    const numerator = p + z2 / (2 * total) - z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total);
    const denominator = 1 + z2 / total;
    return Number(Math.max(0, numerator / denominator).toFixed(6));
  }
}
