import { AiLeakPredictionProfilerService } from './ai-leak-prediction-profiler.service';

describe('AiLeakPredictionProfilerService', () => {
  let service: AiLeakPredictionProfilerService;

  beforeEach(() => {
    service = new AiLeakPredictionProfilerService();
  });

  it('does not trigger false leak alerts on flat heap deltas and rejects NaN', () => {
    expect(service.predictLeakProbability([0, 0, 0, 0])).toEqual({
      leakProbability: 0.15,
      warningIssued: false,
    });
    expect(() => service.predictLeakProbability([1, 2, Number.NaN, 4])).toThrow();
  });

  it('flags sustained monotonic growth across 4+ samples', () => {
    expect(service.predictLeakProbability([10, 20, 30, 40])).toEqual({
      leakProbability: 0.92,
      warningIssued: true,
    });
  });
});
