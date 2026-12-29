/**
 * Deterministic Tie-Breaking Leaderboard Sort (Issue #8509)
 */

export interface LeaderboardSortableRow {
  userId: string;
  score: number;
  updatedAt: string;
}

export function sortLeaderboardDeterministic<T extends LeaderboardSortableRow>(
  rows: ReadonlyArray<T>,
): T[] {
  return [...rows].sort(
    (a, b) =>
      b.score - a.score ||
      a.updatedAt.localeCompare(b.updatedAt) ||
      a.userId.localeCompare(b.userId),
  );
}
