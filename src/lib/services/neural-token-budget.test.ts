import { describe, expect, it, vi } from 'vitest';
import {
  estimateTokenCount,
  runWithAutocompleteTelemetry,
  truncatePromptToTokenBudget,
} from './neural-token-budget';

describe('Neural Autocomplete Token Budget (#8552)', () => {
  it('truncates long context from the left to keep recent cursor code within budget', () => {
    const context = 'a'.repeat(400) + 'TAIL_CURSOR';
    const res = truncatePromptToTokenBudget(context, 20);
    expect(res.truncated).toBe(true);
    expect(res.estimatedTokens).toBeLessThanOrEqual(20);
    expect(res.prompt.endsWith('TAIL_CURSOR')).toBe(true);
  });

  it('emits latency telemetry per completion request', async () => {
    const sink = vi.fn();
    const { result, telemetry } = await runWithAutocompleteTelemetry(
      'const x = 1;',
      50,
      async (prompt) => prompt + ' // done',
      sink,
    );
    expect(result).toContain('// done');
    expect(telemetry.truncated).toBe(false);
    expect(telemetry.estimatedPromptTokens).toBe(estimateTokenCount('const x = 1;'));
    expect(telemetry.latencyMs).toBeGreaterThanOrEqual(0);
    expect(sink).toHaveBeenCalledTimes(1);
  });
});
