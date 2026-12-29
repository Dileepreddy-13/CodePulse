/**
 * Neural Autocomplete Token Budget Truncation & Latency Telemetry (Issue #8552)
 */

export interface TokenBudgetResult {
  prompt: string;
  estimatedTokens: number;
  truncated: boolean;
  maxTokens: number;
}

export interface AutocompleteTelemetryEvent {
  latencyMs: number;
  estimatedPromptTokens: number;
  truncated: boolean;
  timestamp: string;
}

export function estimateTokenCount(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Truncates prompt context from the left (keeping the most recent cursor context)
 * so estimated token count stays strictly within `maxTokens`.
 */
export function truncatePromptToTokenBudget(
  context: string,
  maxTokens: number,
): TokenBudgetResult {
  const safeMax = Math.max(1, Math.floor(maxTokens));
  const estimated = estimateTokenCount(context);

  if (estimated <= safeMax) {
    return {
      prompt: context,
      estimatedTokens: estimated,
      truncated: false,
      maxTokens: safeMax,
    };
  }

  const maxChars = safeMax * 4;
  const sliced = context.slice(Math.max(0, context.length - maxChars));
  return {
    prompt: sliced,
    estimatedTokens: estimateTokenCount(sliced),
    truncated: true,
    maxTokens: safeMax,
  };
}

export async function runWithAutocompleteTelemetry<T>(
  context: string,
  maxTokens: number,
  complete: (prompt: string) => Promise<T>,
  onTelemetry?: (event: AutocompleteTelemetryEvent) => void,
): Promise<{ result: T; telemetry: AutocompleteTelemetryEvent }> {
  const budgeted = truncatePromptToTokenBudget(context, maxTokens);
  const start = performance.now();
  const result = await complete(budgeted.prompt);
  const latencyMs = Number(Math.max(0, performance.now() - start).toFixed(2));

  const telemetry: AutocompleteTelemetryEvent = {
    latencyMs,
    estimatedPromptTokens: budgeted.estimatedTokens,
    truncated: budgeted.truncated,
    timestamp: new Date().toISOString(),
  };
  onTelemetry?.(telemetry);

  return { result, telemetry };
}
