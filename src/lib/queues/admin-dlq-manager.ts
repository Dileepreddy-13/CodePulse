/**
 * Admin Dead-Letter Queue (DLQ) Inspector & Safe Replay Manager (Issue #8532)
 */

export interface DlqJobRecord {
  id: string;
  queue: string;
  payload: Record<string, unknown>;
  error: string;
  replayCount: number;
  maxReplays: number;
  failedAt: string;
}

export class DlqForbiddenError extends Error {
  public readonly statusCode = 403;
  constructor(message = 'Admin RBAC required for DLQ operations') {
    super(message);
    this.name = 'DlqForbiddenError';
  }
}

export class DlqReplayLimitError extends Error {
  public readonly statusCode = 409;
  constructor(jobId: string, maxReplays: number) {
    super(`DLQ job "${jobId}" reached max replay limit (${maxReplays})`);
    this.name = 'DlqReplayLimitError';
  }
}

export class AdminDlqManager {
  private readonly jobs = new Map<string, DlqJobRecord>();

  addFailedJob(job: Omit<DlqJobRecord, 'replayCount'> & { replayCount?: number }): void {
    this.jobs.set(job.id, {
      ...job,
      replayCount: job.replayCount ?? 0,
    });
  }

  inspect(role: string, queue?: string): DlqJobRecord[] {
    if (role !== 'admin') throw new DlqForbiddenError();
    const list = Array.from(this.jobs.values());
    return queue ? list.filter((j) => j.queue === queue) : list;
  }

  async replay(
    role: string,
    jobId: string,
    requeue: (job: DlqJobRecord) => Promise<void> | void,
  ): Promise<DlqJobRecord> {
    if (role !== 'admin') throw new DlqForbiddenError();
    const job = this.jobs.get(jobId);
    if (!job) throw new Error(`DLQ job "${jobId}" not found`);
    if (job.replayCount >= job.maxReplays) {
      throw new DlqReplayLimitError(jobId, job.maxReplays);
    }

    job.replayCount += 1;
    await requeue({ ...job });
    this.jobs.delete(jobId);
    return { ...job };
  }
}
