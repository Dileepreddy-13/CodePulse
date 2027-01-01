/**
 * Holt Double Exponential Smoothing Forecaster [ANALYTICS-ENG-07]
 * Tracks level and trend components to project future workload demand.
 */
export class SeasonalHoltForecasterService {
  private readonly alpha: number;
  private readonly beta: number;

  constructor(alpha = 0.4, beta = 0.2) {
    if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) {
      throw new Error('alpha must be a finite number in [0, 1]');
    }
    if (!Number.isFinite(beta) || beta < 0 || beta > 1) {
      throw new Error('beta must be a finite number in [0, 1]');
    }
    this.alpha = alpha;
    this.beta = beta;
  }

  public forecast(series: ReadonlyArray<number>, horizonSteps = 1): number[] {
    if (!Number.isInteger(horizonSteps) || horizonSteps < 1) {
      throw new Error('horizonSteps must be a positive integer');
    }
    if (!Array.isArray(series) || series.length === 0) return [];
    if (series.some((v) => !Number.isFinite(v))) {
      throw new Error('series must contain only finite numbers');
    }
    if (series.length === 1) return Array(horizonSteps).fill(series[0]);

    let level = series[0];
    let trend = series[1] - series[0];

    for (let i = 1; i < series.length; i++) {
      const prevLevel = level;
      level = this.alpha * series[i] + (1 - this.alpha) * (level + trend);
      trend = this.beta * (level - prevLevel) + (1 - this.beta) * trend;
    }

    const out: number[] = [];
    for (let h = 1; h <= horizonSteps; h++) {
      out.push(Number((level + h * trend).toFixed(4)));
    }
    return out;
  }
}
