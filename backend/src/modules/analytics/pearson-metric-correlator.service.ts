/**
 * Pearson Correlation Analyzer [ANALYTICS-ENG-06]
 * Computes sample Pearson correlation coefficient r in [-1, 1] for paired metrics.
 */
export class PearsonMetricCorrelatorService {
  public correlate(xs: ReadonlyArray<number>, ys: ReadonlyArray<number>): number {
    if (xs.length !== ys.length || xs.length < 2) return 0;
    const n = xs.length;
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;

    let num = 0;
    let denX = 0;
    let denY = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - meanX;
      const dy = ys[i] - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    const den = Math.sqrt(denX * denY);
    return den === 0 ? 0 : Number((num / den).toFixed(6));
  }
}
