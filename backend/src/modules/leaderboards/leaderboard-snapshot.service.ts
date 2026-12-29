import { Injectable } from '@nestjs/common';

export type SnapshotPeriodType = 'WEEKLY' | 'MONTHLY';

export interface LeaderboardSnapshotInput {
  userId: string;
  score: number;
  username?: string;
}

export interface LeaderboardSnapshotRecord {
  periodKey: string;
  periodType: SnapshotPeriodType;
  userId: string;
  username?: string;
  rank: number;
  score: number;
  capturedAt: Date;
}

export interface LeaderboardSnapshotStore {
  upsert(record: LeaderboardSnapshotRecord): Promise<LeaderboardSnapshotRecord>;
  findByPeriod(
    periodKey: string,
    limit?: number,
  ): Promise<LeaderboardSnapshotRecord[]>;
}

/**
 * Computes an ISO-week (`YYYY-Www`) or calendar-month (`YYYY-MM`) period key in UTC.
 */
export function formatSnapshotPeriodKey(
  periodType: SnapshotPeriodType,
  date: Date = new Date(),
): string {
  const year = date.getUTCFullYear();
  if (periodType === 'MONTHLY') {
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  // ISO-8601 week calculation in UTC
  const tmp = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const isoYear = tmp.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${isoYear}-W${String(weekNo).padStart(2, '0')}`;
}

export class InMemoryLeaderboardSnapshotStore implements LeaderboardSnapshotStore {
  private readonly records = new Map<string, LeaderboardSnapshotRecord>();

  private key(periodKey: string, userId: string): string {
    return `${periodKey}::${userId}`;
  }

  async upsert(
    record: LeaderboardSnapshotRecord,
  ): Promise<LeaderboardSnapshotRecord> {
    const entry = { ...record };
    this.records.set(this.key(record.periodKey, record.userId), entry);
    return entry;
  }

  async findByPeriod(
    periodKey: string,
    limit = 100,
  ): Promise<LeaderboardSnapshotRecord[]> {
    const safeLimit = Math.max(1, Math.min(Math.floor(limit), 1000));
    return Array.from(this.records.values())
      .filter((r) => r.periodKey === periodKey)
      .sort((a, b) => a.rank - b.rank || a.userId.localeCompare(b.userId))
      .slice(0, safeLimit);
  }
}

@Injectable()
export class LeaderboardSnapshotService {
  private readonly store: LeaderboardSnapshotStore;

  constructor(store?: LeaderboardSnapshotStore) {
    this.store = store ?? new InMemoryLeaderboardSnapshotStore();
  }

  /**
   * Deterministically ranks entries and idempotently upserts one snapshot row
   * per `(periodKey, userId)`. Re-running for the same period updates rows in place.
   */
  async persistSnapshot(
    periodType: SnapshotPeriodType,
    entries: LeaderboardSnapshotInput[],
    options?: { date?: Date; periodKey?: string },
  ): Promise<{ periodKey: string; count: number; records: LeaderboardSnapshotRecord[] }> {
    const capturedAt = options?.date ?? new Date();
    const periodKey =
      options?.periodKey ?? formatSnapshotPeriodKey(periodType, capturedAt);

    // Deterministic descending score sort with userId tie-breaker
    const sorted = [...entries].sort(
      (a, b) => b.score - a.score || a.userId.localeCompare(b.userId),
    );

    const records: LeaderboardSnapshotRecord[] = [];
    for (let i = 0; i < sorted.length; i++) {
      const entry = sorted[i];
      const saved = await this.store.upsert({
        periodKey,
        periodType,
        userId: entry.userId,
        username: entry.username,
        rank: i + 1,
        score: entry.score,
        capturedAt,
      });
      records.push(saved);
    }

    return {
      periodKey,
      count: records.length,
      records,
    };
  }

  async getSnapshotHistory(
    periodKey: string,
    limit = 100,
  ): Promise<LeaderboardSnapshotRecord[]> {
    return this.store.findByPeriod(periodKey, limit);
  }
}
