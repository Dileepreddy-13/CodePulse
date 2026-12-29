import { randomInt } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import {
  EloBracketTier,
  ELO_BRACKET_CONFIGS,
  GhostHumanTraits,
  GhostKeystrokeFrame,
} from './ai-ghost-persona.types';

export interface TrajectoryMilestone {
  phase: 'PLANNING' | 'SCAFFOLD' | 'DRAFTING' | 'TEST_RUN' | 'REFACTOR' | 'SUBMIT';
  description: string;
  astSnapshot: string;
  pauseDurationMs: number;
  expectedTestPassCount: number;
  totalTestCount: number;
}

export interface GhostAstTrajectory {
  bracket: EloBracketTier;
  milestones: TrajectoryMilestone[];
  totalExpectedDurationMs: number;
  finalCode: string;
}

@Injectable()
export class AiGhostAstTrajectoryService {
  private readonly logger = new Logger(AiGhostAstTrajectoryService.name);

  /**
   * Generates a multi-phase battle trajectory calibrated to the ghost's ELO bracket.
   * Reproduces realistic human coding stages:
   * 1. Deliberate problem comprehension pause
   * 2. Scaffolding & type declarations
   * 3. Core draft with human keystroke jitter and intermediate typos
   * 4. Premature or planned test suite invocation
   * 5. Test-driven refactoring and boundary repair
   * 6. Final verification and submission
   */
  public generateTrajectory(bracket: EloBracketTier, challengeType = 'two-sum'): GhostAstTrajectory {
    const traits = ELO_BRACKET_CONFIGS[bracket];
    const milestones: TrajectoryMilestone[] = [];

    // Milestone 1: Planning / Reading problem statements
    const planningMs = traits.initialPlanningPauseSec * 1000;
    milestones.push({
      phase: 'PLANNING',
      description: `Re-reading problem statements and constraint limits (${traits.initialPlanningPauseSec}s deliberate pause)`,
      astSnapshot: '// Analyzing problem statement and boundary constraints...',
      pauseDurationMs: planningMs,
      expectedTestPassCount: 0,
      totalTestCount: 5,
    });

    if (bracket === '1200') {
      // 1200 ELO: Brute-force approach with naive nested loops and off-by-one errors
      milestones.push({
        phase: 'SCAFFOLD',
        description: 'Writing naive signature and return array',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  let res = [];\n  return res;\n}`,
        pauseDurationMs: 3200,
        expectedTestPassCount: 0,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'DRAFTING',
        description: 'Drafting brute force O(N^2) loop with typos',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  for (let i = 0; i <= nums.length; i++) {\n    for (let j = i; j <= nums.length; j++) {\n      if (nums[i] + nums[j] == target) {\n        return [i, j];\n      }\n    }\n  }\n  return [];\n}`,
        pauseDurationMs: 4500,
        expectedTestPassCount: 1,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'TEST_RUN',
        description: 'Premature test run: Fails with out-of-bounds error on nums.length',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  for (let i = 0; i <= nums.length; i++) {\n    for (let j = i; j <= nums.length; j++) {\n      if (nums[i] + nums[j] == target) {\n        return [i, j];\n      }\n    }\n  }\n  return [];\n}`,
        pauseDurationMs: 7000, // Long pause reading test failure trace
        expectedTestPassCount: 2,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'REFACTOR',
        description: 'Refactoring loop bounds to prevent self-pairing and index overflow',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  for (let i = 0; i < nums.length; i++) {\n    for (let j = i + 1; j < nums.length; j++) {\n      if (nums[i] + nums[j] === target) {\n        return [i, j];\n      }\n    }\n  }\n  return [];\n}`,
        pauseDurationMs: 3800,
        expectedTestPassCount: 5,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'SUBMIT',
        description: 'Final submission: O(N^2) pass on standard tests',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  for (let i = 0; i < nums.length; i++) {\n    for (let j = i + 1; j < nums.length; j++) {\n      if (nums[i] + nums[j] === target) {\n        return [i, j];\n      }\n    }\n  }\n  return [];\n}`,
        pauseDurationMs: 1200,
        expectedTestPassCount: 5,
        totalTestCount: 5,
      });
    } else if (bracket === '1600') {
      // 1600 ELO: Hash-map approach with a minor edge-case bug in initial draft
      milestones.push({
        phase: 'SCAFFOLD',
        description: 'Creating hash map structure and types',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  const seen = new Map<number, number>();\n  return [];\n}`,
        pauseDurationMs: 2500,
        expectedTestPassCount: 0,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'DRAFTING',
        description: 'Drafting hash table complement lookup',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  const seen = new Map<number, number>();\n  for (let i = 0; i < nums.length; i++) {\n    const comp = target - nums[i];\n    if (seen.has(comp)) {\n      return [seen.get(comp)!, i];\n    }\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
        pauseDurationMs: 3200,
        expectedTestPassCount: 4,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'TEST_RUN',
        description: 'Running test suite: 4/5 passed, checking zero-complement edge case',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  const seen = new Map<number, number>();\n  for (let i = 0; i < nums.length; i++) {\n    const comp = target - nums[i];\n    if (seen.has(comp)) {\n      return [seen.get(comp)!, i];\n    }\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
        pauseDurationMs: 3500,
        expectedTestPassCount: 4,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'REFACTOR',
        description: 'Surgical edge case refactoring for zero and negative integers',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  const map = new Map<number, number>();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    const prevIndex = map.get(complement);\n    if (prevIndex !== undefined) {\n      return [prevIndex, i];\n    }\n    map.set(nums[i], i);\n  }\n  return [];\n}`,
        pauseDurationMs: 1800,
        expectedTestPassCount: 5,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'SUBMIT',
        description: 'Clean O(N) submission passing 100% tests',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  const map = new Map<number, number>();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    const prevIndex = map.get(complement);\n    if (prevIndex !== undefined) {\n      return [prevIndex, i];\n    }\n    map.set(nums[i], i);\n  }\n  return [];\n}`,
        pauseDurationMs: 900,
        expectedTestPassCount: 5,
        totalTestCount: 5,
      });
    } else {
      // 2100 ELO: Grandmaster Specialist - Upfront pause, zero typos, single flawless pass
      milestones.push({
        phase: 'SCAFFOLD',
        description: 'Architecture & high-performance lookup preparation',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  const lookup: Record<number, number> = Object.create(null);\n}`,
        pauseDurationMs: 1400,
        expectedTestPassCount: 0,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'DRAFTING',
        description: 'Flawless allocation-free loop with bitwise optimization',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  const map = new Map<number, number>();\n  const len = nums.length;\n  for (let i = 0; i < len; i++) {\n    const complement = target - nums[i];\n    const match = map.get(complement);\n    if (match !== undefined) {\n      return [match, i];\n    }\n    map.set(nums[i], i);\n  }\n  return [];\n}`,
        pauseDurationMs: 1600,
        expectedTestPassCount: 5,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'TEST_RUN',
        description: 'Single comprehensive test run: 5/5 immediate pass',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  const map = new Map<number, number>();\n  const len = nums.length;\n  for (let i = 0; i < len; i++) {\n    const complement = target - nums[i];\n    const match = map.get(complement);\n    if (match !== undefined) {\n      return [match, i];\n    }\n    map.set(nums[i], i);\n  }\n  return [];\n}`,
        pauseDurationMs: 1100,
        expectedTestPassCount: 5,
        totalTestCount: 5,
      });

      milestones.push({
        phase: 'SUBMIT',
        description: 'Final submission: Top 99.8th percentile execution velocity',
        astSnapshot: `function twoSum(nums: number[], target: number): number[] {\n  const map = new Map<number, number>();\n  const len = nums.length;\n  for (let i = 0; i < len; i++) {\n    const complement = target - nums[i];\n    const match = map.get(complement);\n    if (match !== undefined) {\n      return [match, i];\n    }\n    map.set(nums[i], i);\n  }\n  return [];\n}`,
        pauseDurationMs: 500,
        expectedTestPassCount: 5,
        totalTestCount: 5,
      });
    }

    const totalDuration = milestones.reduce((sum, m) => sum + m.pauseDurationMs, 0);
    const finalCode = milestones[milestones.length - 1].astSnapshot;

    return {
      bracket,
      milestones,
      totalExpectedDurationMs: totalDuration,
      finalCode,
    };
  }

  /**
   * Generates a realistic keystroke frame stream reproducing human flight times,
   * dwell times, deliberate pauses to re-read problem statements, and intermediate syntax typos.
   */
  public generateKeystrokeFrames(
    bracket: EloBracketTier,
    targetCode: string,
    maxFrames = 150,
  ): GhostKeystrokeFrame[] {
    const traits = ELO_BRACKET_CONFIGS[bracket];
    const frames: GhostKeystrokeFrame[] = [];
    let currentText = '';
    let seq = 0;
    let accumulatedTimestamp = Date.now();

    // 1. Initial deliberate planning pause
    const initialPlanningDelay = traits.initialPlanningPauseSec * 1000;
    accumulatedTimestamp += initialPlanningDelay;
    seq++;
    frames.push({
      sequence: seq,
      char: '',
      patch: '',
      delayMs: initialPlanningDelay,
      isTypo: false,
      isBackspace: false,
      isPause: true,
      phase: 'PLANNING',
      cursorLine: 1,
      cursorCol: 1,
      timestampMs: accumulatedTimestamp,
    });

    const targetSlice = targetCode.slice(0, maxFrames);
    let pauseCounter = 0;

    for (let i = 0; i < targetSlice.length; i++) {
      const char = targetSlice[i];
      seq++;

      const randUnit = () => randomInt(0, 1_000_000) / 1_000_000;
      // Compute Gaussian-like keystroke delay with standard deviation
      const u1 = Math.max(0.0001, randUnit());
      const u2 = randUnit();
      const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
      const gaussianJitter = z0 * traits.keyIntervalStdDevMs;
      let delayMs = Math.round(Math.max(35, traits.keyIntervalMeanMs + gaussianJitter));

      // Extra pause on newline or block start
      if (char === '\n' || char === '{') {
        delayMs += Math.round(200 + randUnit() * 300);
      }

      // Check if we should insert a "re-read problem statement" deliberate pause
      if (
        pauseCounter < traits.reReadProblemPauseCount &&
        i > 0 &&
        i % Math.floor(targetSlice.length / (traits.reReadProblemPauseCount + 1)) === 0
      ) {
        pauseCounter++;
        const [pMin, pMax] = traits.reReadProblemPauseRangeSec;
        const reReadPauseMs = Math.round((pMin + randUnit() * (pMax - pMin)) * 1000);
        accumulatedTimestamp += reReadPauseMs;

        frames.push({
          sequence: seq,
          char: '',
          patch: currentText,
          delayMs: reReadPauseMs,
          isTypo: false,
          isBackspace: false,
          isPause: true,
          phase: 'DRAFTING',
          cursorLine: currentText.split('\n').length,
          cursorCol: currentText.split('\n').pop()?.length || 1,
          timestampMs: accumulatedTimestamp,
        });
        seq++;
      }

      // Typo simulation: inject typo character followed by hesitation and backspace
      const shouldTypo = randUnit() < traits.syntaxTypoProbability && /[a-zA-Z]/.test(char);
      if (shouldTypo) {
        const typoChar = String.fromCharCode(char.charCodeAt(0) + (randUnit() > 0.5 ? 1 : -1));
        const typoBuffer = currentText + typoChar;
        accumulatedTimestamp += delayMs;

        // Frame 1: Mistyped character
        frames.push({
          sequence: seq++,
          char: typoChar,
          patch: typoBuffer,
          delayMs,
          isTypo: true,
          isBackspace: false,
          isPause: false,
          phase: 'DRAFTING',
          cursorLine: typoBuffer.split('\n').length,
          cursorCol: typoBuffer.split('\n').pop()?.length || 1,
          timestampMs: accumulatedTimestamp,
        });

        // Frame 2: Hesitation pause after noticing typo
        const hesitation = traits.backspaceHesitationMs + Math.round(randUnit() * 100);
        accumulatedTimestamp += hesitation;
        frames.push({
          sequence: seq++,
          char: '',
          patch: typoBuffer,
          delayMs: hesitation,
          isTypo: false,
          isBackspace: false,
          isPause: true,
          phase: 'DRAFTING',
          cursorLine: typoBuffer.split('\n').length,
          cursorCol: typoBuffer.split('\n').pop()?.length || 1,
          timestampMs: accumulatedTimestamp,
        });

        // Frame 3: Backspace correction
        const backspaceDelay = Math.round(80 + randUnit() * 60);
        accumulatedTimestamp += backspaceDelay;
        frames.push({
          sequence: seq++,
          char: '\b',
          patch: currentText,
          delayMs: backspaceDelay,
          isTypo: false,
          isBackspace: true,
          isPause: false,
          phase: 'DRAFTING',
          cursorLine: currentText.split('\n').length,
          cursorCol: currentText.split('\n').pop()?.length || 1,
          timestampMs: accumulatedTimestamp,
        });
      }

      // Normal keystroke
      currentText += char;
      accumulatedTimestamp += delayMs;
      const lines = currentText.split('\n');

      frames.push({
        sequence: seq,
        char,
        patch: currentText,
        delayMs,
        isTypo: false,
        isBackspace: false,
        isPause: false,
        phase: i > targetSlice.length * 0.75 ? 'REFACTOR' : 'DRAFTING',
        cursorLine: lines.length,
        cursorCol: lines[lines.length - 1].length,
        timestampMs: accumulatedTimestamp,
      });
    }

    return frames;
  }
}
