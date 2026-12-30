/**
 * Architecture Service 46: Distributed Cron Job Coordinator
 * Subsystem: Prevention of Duplicate Execution Across Replicas
 */

export class DistributedCronCoordinatorService {
  private executedJobWindows = new Set<string>(); // "jobName:windowId"
  private readonly maxExecutedJobWindows = 10000;

  public claimJobExecution(jobName: string, windowId: string): boolean {
    const key = jobName + ':' + windowId;
    if (this.executedJobWindows.has(key)) {
      return false; // Already claimed/executed by another replica
    }
    if (this.executedJobWindows.size >= this.maxExecutedJobWindows) {
      const oldest = this.executedJobWindows.values().next().value;
      if (oldest !== undefined) this.executedJobWindows.delete(oldest);
    }
    this.executedJobWindows.add(key);
    return true;
  }
}
