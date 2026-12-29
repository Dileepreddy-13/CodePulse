import { NextResponse } from "next/server";

export const ALLOWED_CHALLENGE_DIFFICULTIES = [
  "beginner",
  "intermediate",
  "advanced",
] as const;

export type ChallengeDifficulty =
  (typeof ALLOWED_CHALLENGE_DIFFICULTIES)[number];

export interface ChallengeFilterable {
  difficulty: string;
  languages?: readonly string[];
  language?: string;
}

export type ChallengeFilterParseResult =
  | {
      ok: true;
      difficulty?: ChallengeDifficulty;
      languages: string[];
    }
  | {
      ok: false;
      status: 400;
      error: string;
    };

export function parseChallengeListFilters(params: {
  difficulty?: string | null;
  language?: string | null;
  languages?: string | null;
}): ChallengeFilterParseResult {
  let normalizedDifficulty: ChallengeDifficulty | undefined;

  if (params.difficulty && params.difficulty.trim().length > 0) {
    const candidate = params.difficulty.trim().toLowerCase();
    if (
      !ALLOWED_CHALLENGE_DIFFICULTIES.includes(candidate as ChallengeDifficulty)
    ) {
      return {
        ok: false,
        status: 400,
        error: `Unsupported difficulty "${params.difficulty}". Allowed: ${ALLOWED_CHALLENGE_DIFFICULTIES.join(", ")}`,
      };
    }
    normalizedDifficulty = candidate as ChallengeDifficulty;
  }

  const rawLangs = [params.language, params.languages]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .flatMap((v) => v.split(","))
    .map((v) => v.trim().toLowerCase())
    .filter((v) => v.length > 0);

  return {
    ok: true,
    difficulty: normalizedDifficulty,
    languages: Array.from(new Set(rawLangs)),
  };
}

export function filterChallenges<T extends ChallengeFilterable>(
  challenges: readonly T[],
  filter: { difficulty?: ChallengeDifficulty; languages?: readonly string[] },
): T[] {
  return challenges.filter((item) => {
    if (
      filter.difficulty &&
      item.difficulty.trim().toLowerCase() !== filter.difficulty
    ) {
      return false;
    }

    if (filter.languages && filter.languages.length > 0) {
      const itemLangs = new Set(
        [...(item.languages ?? []), ...(item.language ? [item.language] : [])]
          .map((l) => l.trim().toLowerCase())
          .filter(Boolean),
      );
      const hasMatch = filter.languages.some((lang) => itemLangs.has(lang));
      if (!hasMatch) {
        return false;
      }
    }

    return true;
  });
}

export function createChallengeFilterErrorResponse(
  error: string,
): NextResponse {
  return NextResponse.json(
    {
      error,
      code: "INVALID_CHALLENGE_FILTER",
      status: 400,
    },
    { status: 400 },
  );
}
