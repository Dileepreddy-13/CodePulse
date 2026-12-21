export const DEFAULT_MAX_OUTPUT_CHARS = 2048;
export const TRUNCATION_SUFFIX = '\n...[output truncated]';
export const HIDDEN_PLACEHOLDER = '[hidden]';

export interface TestCaseExecutionInput {
  id: string;
  passed: boolean;
  hidden?: boolean;
  input?: string;
  expectedOutput?: string;
  actualOutput?: string;
  stdout?: string;
  stderr?: string;
  runtimeMs: number;
  memoryKb?: number;
}

export interface AggregatedTestCaseResult {
  id: string;
  passed: boolean;
  hidden: boolean;
  input?: string;
  expectedOutput?: string;
  actualOutput?: string;
  stdout: string;
  stderr: string;
  runtimeMs: number;
  memoryKb: number;
  truncated: boolean;
}

export interface AggregatedSubmissionSummary {
  totalCount: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  totalRuntimeMs: number;
  peakMemoryKb: number;
  cases: AggregatedTestCaseResult[];
}

function capOutput(
  raw: string | undefined,
  maxChars: number,
): { text: string; truncated: boolean } {
  const value = raw ?? '';
  if (value.length <= maxChars) {
    return { text: value, truncated: false };
  }
  const keep = Math.max(0, maxChars - TRUNCATION_SUFFIX.length);
  return {
    text: `${value.slice(0, keep)}${TRUNCATION_SUFFIX}`,
    truncated: true,
  };
}

/**
 * Deterministically aggregates challenge test-case execution results:
 * - Sums pass/fail counts and runtime, tracks peak memory.
 * - Caps stdout/stderr to `maxOutputChars` to prevent response bloat.
 * - Masks hidden test-case inputs, expected outputs, and actual outputs.
 */
export function aggregateChallengeSubmission(
  rawCases: TestCaseExecutionInput[],
  options?: { maxOutputChars?: number },
): AggregatedSubmissionSummary {
  const maxChars = Math.max(
    64,
    Math.floor(options?.maxOutputChars ?? DEFAULT_MAX_OUTPUT_CHARS),
  );

  // Deterministic ordering by test case ID
  const ordered = [...rawCases].sort((a, b) => a.id.localeCompare(b.id));

  let passedCount = 0;
  let failedCount = 0;
  let totalRuntimeMs = 0;
  let peakMemoryKb = 0;

  const cases: AggregatedTestCaseResult[] = ordered.map((tc) => {
    const isHidden = Boolean(tc.hidden);
    const runtimeMs =
      Number.isFinite(tc.runtimeMs) && tc.runtimeMs >= 0 ? tc.runtimeMs : 0;
    const memoryKb =
      tc.memoryKb !== undefined && Number.isFinite(tc.memoryKb) && tc.memoryKb >= 0
        ? tc.memoryKb
        : 0;

    if (tc.passed) passedCount += 1;
    else failedCount += 1;

    totalRuntimeMs = Number((totalRuntimeMs + runtimeMs).toFixed(3));
    if (memoryKb > peakMemoryKb) peakMemoryKb = memoryKb;

    const stdoutCap = capOutput(isHidden ? '' : tc.stdout, maxChars);
    const stderrCap = capOutput(isHidden ? '' : tc.stderr, maxChars);

    return {
      id: tc.id,
      passed: tc.passed,
      hidden: isHidden,
      input: isHidden ? HIDDEN_PLACEHOLDER : tc.input,
      expectedOutput: isHidden ? HIDDEN_PLACEHOLDER : tc.expectedOutput,
      actualOutput: isHidden ? HIDDEN_PLACEHOLDER : tc.actualOutput,
      stdout: stdoutCap.text,
      stderr: stderrCap.text,
      runtimeMs,
      memoryKb,
      truncated: stdoutCap.truncated || stderrCap.truncated,
    };
  });

  return {
    totalCount: cases.length,
    passedCount,
    failedCount,
    allPassed: cases.length > 0 && failedCount === 0,
    totalRuntimeMs,
    peakMemoryKb,
    cases,
  };
}
