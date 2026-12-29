import { AiCodeGradingEngine } from './ai-code-grading-engine.service';

describe('AiCodeGradingEngine', () => {
  let engine: AiCodeGradingEngine;

  beforeEach(() => {
    engine = new AiCodeGradingEngine();
  });

  it('rejects out-of-range testPassRatio and NaN/negative metrics', () => {
    expect(() => engine.gradeSubmission(1.5, 5, false, 50)).toThrow();
    expect(() => engine.gradeSubmission(-0.1, 5, false, 50)).toThrow();
    expect(() => engine.gradeSubmission(Number.NaN, 5, false, 50)).toThrow();
    expect(() => engine.gradeSubmission(1, -1, false, 50)).toThrow();
    expect(() => engine.gradeSubmission(1, 5, false, -10)).toThrow();
  });

  it('computes bounded compositeScore up to 100 for valid inputs', () => {
    const res = engine.gradeSubmission(1, 0, false, 50);
    expect(res.compositeScore).toBe(100);
  });
});
