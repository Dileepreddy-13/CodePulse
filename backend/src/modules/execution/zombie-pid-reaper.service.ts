/**
 * Orphaned Sandbox Process Reaper [EXEC-SANDBOX-20]
 * Tracks active sandbox PIDs and reaps timed-out or exited worker entries.
 */
export class ZombiePidReaperService {
  private readonly tracked = new Map<number, { jobId: string; deadlineMs: number }>();

  public register(pid: number, jobId: string, deadlineMs: number): void {
    this.tracked.set(pid, { jobId, deadlineMs });
  }

  public markExited(pid: number): void {
    this.tracked.delete(pid);
  }

  public findExpiredPids(nowMs = Date.now()): number[] {
    const expired: number[] = [];
    for (const [pid, meta] of this.tracked.entries()) {
      if (meta.deadlineMs <= nowMs) expired.push(pid);
    }
    return expired.sort((a, b) => a - b);
  }
}
