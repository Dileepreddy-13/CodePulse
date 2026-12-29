import { AiEvaluationValidator } from './ai-evaluation-validator.service';

describe('AiEvaluationValidator', () => {
  let validator: AiEvaluationValidator;

  beforeEach(() => {
    validator = new AiEvaluationValidator();
  });

  it('rejects negative/NaN test counts or failedTests > totalTests', () => {
    expect(() => validator.validateExecutionResult('s1', -1, 0, '')).toThrow();
    expect(() => validator.validateExecutionResult('s1', 5, -1, '')).toThrow();
    expect(() => validator.validateExecutionResult('s1', 5, 6, '')).toThrow();
    expect(() => validator.validateExecutionResult('s1', Number.NaN, 0, '')).toThrow();
  });

  it('does not false-fail on benign Error substrings when all tests pass', () => {
    const res = validator.validateExecutionResult('s1', 3, 0, 'ErrorBoundary test passed (0 Errors)');
    expect(res.passedAllTests).toBe(true);
    expect(validator.validateExecutionResult('s1', 3, 0, 'TypeError: x is not a function').passedAllTests).toBe(false);
  });
});
