import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class AiLeakPredictionProfilerService {
  private readonly logger = new Logger(AiLeakPredictionProfilerService.name);

  public predictLeakProbability(heapDeltas: number[]): { leakProbability: number; warningIssued: boolean } {
    if (!Array.isArray(heapDeltas) || heapDeltas.some((val) => !Number.isFinite(val))) {
      throw new Error('heapDeltas must be an array of finite numbers');
    }

    const isNonDecreasing = heapDeltas.every((val, i) => i === 0 || val >= heapDeltas[i - 1]);
    const hasNetGrowth = heapDeltas.length >= 4 && heapDeltas[heapDeltas.length - 1] > heapDeltas[0];
    const leakProbability = isNonDecreasing && hasNetGrowth ? 0.92 : 0.15;

    if (leakProbability > 0.8) {
      this.logger.warn(`Memory Leak Probability elevated: ${(leakProbability * 100).toFixed(0)}%`);
    }
    return { leakProbability, warningIssued: leakProbability > 0.8 };
  }
}
