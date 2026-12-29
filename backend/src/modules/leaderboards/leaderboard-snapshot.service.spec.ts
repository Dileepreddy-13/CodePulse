import {
  formatSnapshotPeriodKey,
  LeaderboardSnapshotService,
} from './leaderboard-snapshot.service';

describe('LeaderboardSnapshotService', () => {
  it('formats weekly and monthly UTC period keys deterministically', () => {
    const d = new Date('2026-12-20T12:00:00Z');
    expect(formatSnapshotPeriodKey('MONTHLY', d)).toBe('2026-12');
    expect(formatSnapshotPeriodKey('WEEKLY', d)).toBe('2026-W51');
  });

  it('persists ranked snapshots and breaks ties deterministically by userId', async () => {
    const service = new LeaderboardSnapshotService();
    const res = await service.persistSnapshot(
      'WEEKLY',
      [
        { userId: 'u-charlie', score: 1500, username: 'charlie' },
        { userId: 'u-alice', score: 1500, username: 'alice' },
        { userId: 'u-bob', score: 1800, username: 'bob' },
      ],
      { date: new Date('2026-12-20T00:00:00Z') },
    );

    expect(res.periodKey).toBe('2026-W51');
    expect(res.count).toBe(3);
    expect(res.records.map((r) => [r.rank, r.userId, r.score])).toEqual([
      [1, 'u-bob', 1800],
      [2, 'u-alice', 1500],
      [3, 'u-charlie', 1500],
    ]);
  });

  it('upserts idempotently when re-run for the same period key', async () => {
    const service = new LeaderboardSnapshotService();
    const periodKey = '2026-12';

    await service.persistSnapshot(
      'MONTHLY',
      [
        { userId: 'u1', score: 1000 },
        { userId: 'u2', score: 1200 },
      ],
      { periodKey },
    );

    await service.persistSnapshot(
      'MONTHLY',
      [
        { userId: 'u1', score: 1500 },
        { userId: 'u2', score: 1200 },
      ],
      { periodKey },
    );

    const history = await service.getSnapshotHistory(periodKey);
    expect(history).toHaveLength(2);
    expect(history.map((r) => [r.rank, r.userId, r.score])).toEqual([
      [1, 'u1', 1500],
      [2, 'u2', 1200],
    ]);
  });
});
