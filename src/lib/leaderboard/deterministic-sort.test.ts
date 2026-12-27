import { describe, expect, it } from 'vitest';
import { sortLeaderboardDeterministic } from './deterministic-sort';

describe('Deterministic Leaderboard Sort (#8509)', () => {
  it('breaks tied scores consistently by updatedAt then userId', () => {
    const sorted = sortLeaderboardDeterministic([
      { userId: 'u2', score: 1500, updatedAt: '2026-12-20T02:00:00Z' },
      { userId: 'u1', score: 1500, updatedAt: '2026-12-20T01:00:00Z' },
      { userId: 'u3', score: 1800, updatedAt: '2026-12-20T03:00:00Z' },
    ]);
    expect(sorted.map((r) => r.userId)).toEqual(['u3', 'u1', 'u2']);
  });
});
