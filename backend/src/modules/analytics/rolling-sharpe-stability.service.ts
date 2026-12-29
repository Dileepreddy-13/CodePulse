/**
 * Rolling Velocity Stability Scorer [ANALYTICS-ENG-17]
 * Evaluates team delivery predictability using mean / standard deviation ratio.
 */
export class RollingSharpeStabilityService {
  public stabilityIndex(samples: ReadonlyArray<number>): number {
    if (samples.length < 2) return 0;
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    const variance =
      samples.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / samples.length;
    const stdDev = Math.sqrt(variance);
    return stdDev === 0 ? (mean > 0 ? Infinity : 0) : Number((mean / stdDev).toFixed(4));
  }
}
