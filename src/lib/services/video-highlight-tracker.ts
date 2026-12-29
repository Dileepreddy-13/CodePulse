/**
 * Video Highlight Pipeline Status Tracking & Safe Retries (Issue #8550)
 */

export type HighlightJobStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface HighlightJob {
  id: string;
  battleId: string;
  status: HighlightJobStatus;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  transientFailure: boolean;
  outputUrl: string | null;
  updatedAt: string;
}

export class VideoHighlightJobTracker {
  private readonly jobs = new Map<string, HighlightJob>();

  enqueue(id: string, battleId: string, maxAttempts = 3): HighlightJob {
    const job: HighlightJob = {
      id,
      battleId,
      status: 'queued',
      attempts: 0,
      maxAttempts: Math.max(1, maxAttempts),
      lastError: null,
      transientFailure: false,
      outputUrl: null,
      updatedAt: new Date().toISOString(),
    };
    this.jobs.set(id, job);
    return { ...job };
  }

  markProcessing(id: string): HighlightJob {
    const job = this.require(id);
    job.status = 'processing';
    job.attempts += 1;
    job.updatedAt = new Date().toISOString();
    return { ...job };
  }

  markCompleted(id: string, outputUrl: string): HighlightJob {
    const job = this.require(id);
    job.status = 'completed';
    job.outputUrl = outputUrl;
    job.lastError = null;
    job.transientFailure = false;
    job.updatedAt = new Date().toISOString();
    return { ...job };
  }

  markFailed(id: string, errorMessage: string, transient = true): HighlightJob {
    const job = this.require(id);
    job.status = 'failed';
    job.lastError = errorMessage;
    job.transientFailure = transient;
    job.updatedAt = new Date().toISOString();
    return { ...job };
  }

  canRetry(id: string): boolean {
    const job = this.require(id);
    return job.status === 'failed' && job.transientFailure && job.attempts < job.maxAttempts;
  }

  retry(id: string): HighlightJob {
    const job = this.require(id);
    if (!this.canRetry(id)) {
      throw new Error(`Highlight job "${id}" is not eligible for retry`);
    }
    job.status = 'queued';
    job.updatedAt = new Date().toISOString();
    return { ...job };
  }

  getStatus(id: string): HighlightJob | null {
    const job = this.jobs.get(id);
    return job ? { ...job } : null;
  }

  private require(id: string): HighlightJob {
    const job = this.jobs.get(id);
    if (!job) throw new Error(`Highlight job "${id}" not found`);
    return job;
  }
}
