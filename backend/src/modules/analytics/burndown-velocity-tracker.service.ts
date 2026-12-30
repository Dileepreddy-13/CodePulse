/**
 * Sprint Burndown & Completion ETA Projector [ANALYTICS-ENG-11]
 * Computes daily burn velocity and remaining sprint days needed at current pace.
 */
export class BurndownVelocityTrackerService {
  public projectCompletionDays(totalPoints: number, dailyCompleted: ReadonlyArray<number>): number | null {
    if (!Number.isFinite(totalPoints) || totalPoints < 0) {
      throw new Error('totalPoints must be a finite non-negative number');
    }
    if (!Array.isArray(dailyCompleted) || dailyCompleted.some((d) => !Number.isFinite(d) || d < 0)) {
      throw new Error('dailyCompleted must be an array of finite non-negative numbers');
    }
    const done = dailyCompleted.reduce((a, b) => a + b, 0);
    const remaining = Math.max(0, totalPoints - done);
    if (remaining === 0) return 0;
    if (dailyCompleted.length === 0) return null;
    const avgVelocity = done / dailyCompleted.length;
    if (avgVelocity <= 0) return null;
    return Math.ceil(remaining / avgVelocity);
  }
}
