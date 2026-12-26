/**
 * Execution Wall-Clock Deadline Watchdog [EXEC-SANDBOX-12]
 * Detects both CPU spin-loops and sleeping-process wall-clock stalls.
 */
export class WallClockWatchdogService {
  private readonly maxWallMs: number;

  constructor(maxWallMs = 5000) {
    this.maxWallMs = maxWallMs;
  }

  public evaluate(startedAtMs: number, nowMs = Date.now()): { expired: boolean; elapsedMs: number } {
    const elapsedMs = Math.max(0, nowMs - startedAtMs);
    return { expired: elapsedMs >= this.maxWallMs, elapsedMs };
  }
}
