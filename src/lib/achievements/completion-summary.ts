import { NextResponse } from "next/server";

export interface AchievementItem {
  id: string;
  title: string;
  unlocked: boolean;
  unlockedAt?: string | null;
}

export interface AchievementCompletionSummary<
  T extends AchievementItem = AchievementItem,
> {
  unlocked: T[];
  locked: T[];
  unlockedCount: number;
  totalCount: number;
  percentage: number;
}

export function buildAchievementCompletionSummary<T extends AchievementItem>(
  achievements: readonly T[],
): AchievementCompletionSummary<T> {
  const unlocked: T[] = [];
  const locked: T[] = [];

  for (const item of achievements) {
    if (item.unlocked) {
      unlocked.push(item);
    } else {
      locked.push(item);
    }
  }

  const totalCount = achievements.length;
  const unlockedCount = unlocked.length;
  const percentage =
    totalCount === 0
      ? 0
      : Math.round((unlockedCount / totalCount) * 10000) / 100;

  return {
    unlocked,
    locked,
    unlockedCount,
    totalCount,
    percentage,
  };
}

export function createAchievementsCompletionResponse<T extends AchievementItem>(
  achievements: readonly T[],
): NextResponse<AchievementCompletionSummary<T>> {
  return NextResponse.json(buildAchievementCompletionSummary(achievements), {
    status: 200,
  });
}
