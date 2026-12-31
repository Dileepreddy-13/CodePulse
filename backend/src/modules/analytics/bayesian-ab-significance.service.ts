/**
 * A/B Experiment Two-Proportion Z-Test Calculator [ANALYTICS-ENG-10]
 * Computes conversion lift and statistical significance (95% confidence threshold).
 */
export interface AbTestResult {
  rateA: number;
  rateB: number;
  liftPct: number;
  zScore: number;
  significantAt95: boolean;
}

export class BayesianAbSignificanceService {
  public evaluate(visitorsA: number, convA: number, visitorsB: number, convB: number): AbTestResult {
    if (
      !Number.isFinite(visitorsA) ||
      !Number.isFinite(visitorsB) ||
      !Number.isFinite(convA) ||
      !Number.isFinite(convB) ||
      convA < 0 ||
      convB < 0
    ) {
      throw new Error('Visitor and conversion counts must be finite non-negative numbers');
    }
    if (visitorsA <= 0 || visitorsB <= 0) {
      return { rateA: 0, rateB: 0, liftPct: 0, zScore: 0, significantAt95: false };
    }
    if (convA > visitorsA || convB > visitorsB) {
      throw new Error('Conversions cannot exceed visitor counts');
    }
    const rateA = convA / visitorsA;
    const rateB = convB / visitorsB;
    const pooled = (convA + convB) / (visitorsA + visitorsB);
    const se = Math.sqrt(pooled * (1 - pooled) * (1 / visitorsA + 1 / visitorsB));
    const zScore = se > 0 ? (rateB - rateA) / se : 0;
    const liftPct = rateA > 0 ? ((rateB - rateA) / rateA) * 100 : 0;
    return {
      rateA,
      rateB,
      liftPct: Number(liftPct.toFixed(2)),
      zScore: Number(zScore.toFixed(4)),
      significantAt95: Math.abs(zScore) >= 1.96,
    };
  }
}
