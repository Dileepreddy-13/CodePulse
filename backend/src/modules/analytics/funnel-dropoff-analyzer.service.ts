/**
 * Multi-Step Conversion Funnel Dropoff Analyzer [ANALYTICS-ENG-03]
 * Evaluates ordered step completion counts and step-to-step conversion ratios.
 */
export interface FunnelStepStats {
  step: string;
  users: number;
  conversionFromPrevPct: number;
}

export class FunnelDropoffAnalyzerService {
  private readonly steps: string[];
  private readonly userProgress = new Map<string, Set<string>>();

  constructor(steps: string[]) {
    this.steps = [...steps];
  }

  public recordStep(userId: string, step: string): void {
    let completed = this.userProgress.get(userId);
    if (!completed) {
      completed = new Set();
      this.userProgress.set(userId, completed);
    }
    completed.add(step);
  }

  public evaluateFunnel(): FunnelStepStats[] {
    const counts: number[] = [];
    for (let i = 0; i < this.steps.length; i++) {
      const required = this.steps.slice(0, i + 1);
      let matched = 0;
      for (const completed of this.userProgress.values()) {
        if (required.every((s) => completed.has(s))) matched += 1;
      }
      counts.push(matched);
    }

    return this.steps.map((step, i) => {
      const prev = i === 0 ? counts[0] : counts[i - 1];
      const pct = prev > 0 ? Number(((counts[i] / prev) * 100).toFixed(2)) : 0;
      return { step, users: counts[i], conversionFromPrevPct: pct };
    });
  }
}
