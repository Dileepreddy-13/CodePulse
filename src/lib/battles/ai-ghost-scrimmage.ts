/**
 * Autonomous ELO-Calibrated AI Ghost Scrimmage Client Library
 */

export type EloBracketTier = '1200' | '1600' | '2100';

export interface GhostHumanTraits {
  bracket: EloBracketTier;
  bracketLabel: string;
  nominalElo: number;
  typingSpeedWpmRange: [min: number, max: number];
  keyIntervalMeanMs: number;
  keyIntervalStdDevMs: number;
  reReadProblemPauseRangeSec: [min: number, max: number];
  reReadProblemPauseCount: number;
  syntaxTypoProbability: number;
  backspaceHesitationMs: number;
  testRunCadenceCount: number;
  initialPlanningPauseSec: number;
  algorithmicComplexityGoal: string;
  refactoringStyle: string;
  description: string;
}

export interface GhostPersonaProfile {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string;
  elo: number;
  bracket: EloBracketTier;
  countryCode: string;
  winRatePct: number;
  recentForm: ('W' | 'L')[];
  specialtyTag: string;
  isAiGhost: true;
}

export interface ScrimmageDebriefReport {
  sessionId: string;
  battleId: string;
  matchOutcome: 'VICTORY' | 'DEFEAT' | 'DRAW';
  playerElo: number;
  ghostElo: number;
  estimatedEloDelta: number;
  summaryVerdict: string;
  comparativeMetrics: {
    planningPhase: {
      playerPlanningMs: number;
      ghostPlanningMs: number;
      verdict: string;
    };
    typingVelocity: {
      playerWpm: number;
      ghostWpm: number;
      verdict: string;
    };
    errorRecovery: {
      playerBackspaces: number;
      ghostBackspaces: number;
      backspaceRatio: number;
      verdict: string;
    };
    testExecutionCadence: {
      playerTestRuns: number;
      ghostTestRuns: number;
      verdict: string;
    };
    algorithmicComplexity: {
      playerEstimatedComplexity: string;
      ghostComplexity: string;
      optimalityScore: number;
    };
  };
  coachingRecommendations: {
    category: 'ALGORITHM' | 'PACING' | 'DEBUGGING' | 'TYPING';
    title: string;
    description: string;
    actionableDrill: string;
  }[];
  bracketReadinessScore: number;
  generatedAt: string;
}

export interface PlayerMatchMetricsPayload {
  userId: string;
  userElo: number;
  timeToFirstKeystrokeMs: number;
  averageWpm: number;
  totalKeystrokes: number;
  backspaceCount: number;
  testRunsCount: number;
  solvedInSeconds: number;
  finalCodeLength: number;
  testsPassed: number;
  totalTests: number;
}

/**
 * Client helper to generate synthetic ghost keystroke frames in browser
 */
export function generateClientGhostKeystrokes(
  bracket: EloBracketTier,
  targetCode: string,
): Array<{ patch: string; delayMs: number; isTypo: boolean }> {
  const is2100 = bracket === '2100';
  const is1600 = bracket === '1600';

  const baseDelay = is2100 ? 55 : is1600 ? 90 : 150;
  const typoRate = is2100 ? 0.005 : is1600 ? 0.03 : 0.1;

  const frames: Array<{ patch: string; delayMs: number; isTypo: boolean }> = [];
  let buffer = '';

  for (let i = 0; i < targetCode.length; i++) {
    const char = targetCode[i];

    const rand = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    if (rand < typoRate && /[a-zA-Z]/.test(char)) {
      const typoChar = String.fromCharCode(char.charCodeAt(0) + 1);
      frames.push({ patch: buffer + typoChar, delayMs: baseDelay, isTypo: true });
      frames.push({ patch: buffer, delayMs: baseDelay + 100, isTypo: false });
    }

    buffer += char;
    frames.push({ patch: buffer, delayMs: baseDelay, isTypo: false });
  }

  return frames;
}
