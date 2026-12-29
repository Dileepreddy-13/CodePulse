import { SandboxedSolutionResult } from '../../types/ai';

export class AiEvaluationValidator {
  validateExecutionResult(solutionId: string, totalTests: number, failedTests: number, rawOutput: string): SandboxedSolutionResult {
    if (!Number.isInteger(totalTests) || totalTests < 0) {
      throw new Error('totalTests must be a non-negative integer');
    }
    if (!Number.isInteger(failedTests) || failedTests < 0 || failedTests > totalTests) {
      throw new Error('failedTests must be a non-negative integer <= totalTests');
    }

    const output = typeof rawOutput === 'string' ? rawOutput : '';
    const hasFatalRuntimeError = /\b(TypeError|ReferenceError|SyntaxError|RangeError|FATAL|Unhandled)\b/i.test(output);
    const passedAllTests = totalTests > 0 && failedTests === 0 && !hasFatalRuntimeError;

    return {
      solutionId,
      passedAllTests,
      testsRun: totalTests,
      testsFailed: failedTests,
      executionOutput: output
    };
  }
}
