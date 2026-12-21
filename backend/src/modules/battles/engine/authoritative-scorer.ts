export interface ServerVerifiedMetrics {
  passedTests: number;
  totalTests: number;
  startedAtMs: number;
  submittedAtMs: number;
  maxDurationMs: number;
  memoryUsedMb?: number;
  maxMemoryMb?: number;
}

export interface AuthoritativeScoreResult {
  score: number;
  accuracyScore: number;
  speedBonus: number;
  elapsedMs: number;
  passedTests: number;
  totalTests: number;
  tampered: boolean;
  tamperFlags: string[];
}

const FORBIDDEN_CLIENT_SCORE_FIELDS = [
  'score',
  'completionTimeMs',
  'elapsedMs',
  'passedTests',
  'totalTests',
  'accuracyScore',
  'speedBonus',
  'winnerId',
] as const;

const MAX_ACCURACY_POINTS = 80;
const MAX_SPEED_BONUS_POINTS = 20;

/**
 * Computes a server-authoritative battle score exclusively from server-verified
 * execution metrics and timestamps. Any score/time/test-count fields supplied in
 * an untrusted client payload are ignored and recorded in `tamperFlags`.
 */
export function calculateAuthoritativeBattleScore(
  serverMetrics: ServerVerifiedMetrics,
  untrustedClientPayload?: Record<string, unknown>,
): AuthoritativeScoreResult {
  const tamperFlags: string[] = [];

  if (untrustedClientPayload && typeof untrustedClientPayload === 'object') {
    for (const field of FORBIDDEN_CLIENT_SCORE_FIELDS) {
      if (
        Object.prototype.hasOwnProperty.call(untrustedClientPayload, field) &&
        untrustedClientPayload[field] !== undefined
      ) {
        tamperFlags.push(`ignored_client_field:${field}`);
      }
    }
  }

  const totalTests = Math.max(0, Math.floor(serverMetrics.totalTests));
  const passedTests = Math.min(
    totalTests,
    Math.max(0, Math.floor(serverMetrics.passedTests)),
  );
  const maxDurationMs = Math.max(1, serverMetrics.maxDurationMs);

  // Use strictly server-recorded timestamps clamped to [0, maxDurationMs]
  const rawElapsedMs = serverMetrics.submittedAtMs - serverMetrics.startedAtMs;
  const elapsedMs = Math.min(maxDurationMs, Math.max(0, rawElapsedMs));

  const accuracyRatio = totalTests === 0 ? 0 : passedTests / totalTests;
  const accuracyScore = Number((accuracyRatio * MAX_ACCURACY_POINTS).toFixed(2));

  // Speed bonus is only awarded proportionally to correctness so failing fast yields 0
  const speedRatio = 1 - elapsedMs / maxDurationMs;
  const speedBonus = Number(
    (accuracyRatio * speedRatio * MAX_SPEED_BONUS_POINTS).toFixed(2),
  );

  const score = Number(
    Math.min(100, Math.max(0, accuracyScore + speedBonus)).toFixed(2),
  );

  return {
    score,
    accuracyScore,
    speedBonus,
    elapsedMs,
    passedTests,
    totalTests,
    tampered: tamperFlags.length > 0,
    tamperFlags,
  };
}

/**
 * Determines battle winner strictly from server-authoritative scores with
 * elapsedMs as deterministic tie-breaker (lower server elapsed time wins).
 */
export function resolveAuthoritativeWinner(
  challengerId: string,
  challenger: AuthoritativeScoreResult,
  opponentId: string,
  opponent: AuthoritativeScoreResult,
): string | null {
  if (challenger.score > opponent.score) return challengerId;
  if (opponent.score > challenger.score) return opponentId;
  if (challenger.elapsedMs < opponent.elapsedMs) return challengerId;
  if (opponent.elapsedMs < challenger.elapsedMs) return opponentId;
  return null;
}
