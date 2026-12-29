/**
 * Developer Cohort Retention Matrix Builder [ANALYTICS-ENG-02]
 * Groups users by signup cohort week and computes retention percentages across subsequent weeks.
 */
export class CohortRetentionMatrixService {
  private readonly cohorts = new Map<string, Set<string>>();
  private readonly activity = new Map<string, Set<number>>();

  public registerCohort(cohortKey: string, userId: string): void {
    let users = this.cohorts.get(cohortKey);
    if (!users) {
      users = new Set();
      this.cohorts.set(cohortKey, users);
    }
    users.add(userId);
  }

  public recordActivity(userId: string, weekOffset: number): void {
    let weeks = this.activity.get(userId);
    if (!weeks) {
      weeks = new Set();
      this.activity.set(userId, weeks);
    }
    weeks.add(weekOffset);
  }

  public retentionRatePct(cohortKey: string, weekOffset: number): number {
    const users = this.cohorts.get(cohortKey);
    if (!users || users.size === 0) return 0;
    let active = 0;
    for (const u of users) {
      if (this.activity.get(u)?.has(weekOffset)) active += 1;
    }
    return Number(((active / users.size) * 100).toFixed(2));
  }
}
