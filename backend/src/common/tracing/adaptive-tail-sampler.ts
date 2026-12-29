import { randomInt } from 'node:crypto';

export interface TraceSpanSummary {
  traceId: string;
  durationMs: number;
  hasError: boolean;
}

export class AdaptiveTailOtelSampler {
  constructor(
    private readonly latencyThresholdMs = 500,
    private readonly baseSampleRate = 0.05,
  ) {}

  shouldSample(span: TraceSpanSummary, randomValue = randomInt(0, 1_000_000) / 1_000_000): boolean {
    if (span.hasError || span.durationMs >= this.latencyThresholdMs) {
      return true;
    }
    return randomValue < this.baseSampleRate;
  }
}
