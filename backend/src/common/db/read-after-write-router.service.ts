import { ReadRoutingDecision } from '../../types/db';

export class ReadAfterWriteRouterService {
  private readonly writeTimestamps = new Map<string, number>();
  private readonly maxWriteTimestamps = 50000;

  constructor(private readonly consistencyWindowMs: number = 3000) {}

  public recordWrite(sessionOrUserId: string, timestamp: number = Date.now()): void {
    if (!this.writeTimestamps.has(sessionOrUserId) && this.writeTimestamps.size >= this.maxWriteTimestamps) {
      const oldest = this.writeTimestamps.keys().next().value;
      if (oldest !== undefined) this.writeTimestamps.delete(oldest);
    }
    this.writeTimestamps.set(sessionOrUserId, timestamp);
  }

  public routeRead(sessionOrUserId: string, now: number = Date.now()): ReadRoutingDecision {
    const lastWrite = this.writeTimestamps.get(sessionOrUserId);

    if (lastWrite !== undefined) {
      const elapsed = now - lastWrite;
      if (elapsed < this.consistencyWindowMs) {
        return {
          targetNode: 'primary',
          reason: 'recent_write_window',
          windowRemainingMs: this.consistencyWindowMs - elapsed
        };
      } else {
        // Window expired, clean up entry
        this.writeTimestamps.delete(sessionOrUserId);
      }
    }

    return {
      targetNode: 'replica',
      reason: 'replica_healthy'
    };
  }

  public clear(sessionOrUserId: string): void {
    this.writeTimestamps.delete(sessionOrUserId);
  }
}
