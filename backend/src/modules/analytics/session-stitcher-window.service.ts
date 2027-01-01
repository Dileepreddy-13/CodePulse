/**
 * Inactivity-Gap Event Session Stitcher [ANALYTICS-ENG-15]
 * Groups sorted user event timestamps into discrete sessions using a 30m inactivity threshold.
 */
export class SessionStitcherWindowService {
  private readonly maxGapMs: number;

  constructor(maxGapMs = 1_800_000) {
    if (!Number.isFinite(maxGapMs) || maxGapMs < 0) {
      throw new Error('maxGapMs must be a non-negative finite number');
    }
    this.maxGapMs = maxGapMs;
  }

  public stitchSessions(timestampsMs: ReadonlyArray<number>): number[][] {
    if (!Array.isArray(timestampsMs) || timestampsMs.length === 0) return [];
    if (timestampsMs.some((t) => !Number.isFinite(t))) {
      throw new Error('timestampsMs must contain only finite numbers');
    }
    const sorted = [...timestampsMs].sort((a, b) => a - b);
    const sessions: number[][] = [[sorted[0]]];
    for (let i = 1; i < sorted.length; i++) {
      const current = sessions[sessions.length - 1];
      if (sorted[i] - current[current.length - 1] > this.maxGapMs) {
        sessions.push([sorted[i]]);
      } else {
        current.push(sorted[i]);
      }
    }
    return sessions;
  }
}
