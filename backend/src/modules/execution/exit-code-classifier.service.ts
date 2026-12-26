/**
 * POSIX Signal & Exit-Code Verdict Classifier [EXEC-SANDBOX-07]
 * Translates raw waitpid exit codes and signal numbers into structured judge verdicts.
 */
export type JudgeVerdict = 'OK' | 'TLE' | 'MLE' | 'SIGSEGV' | 'RUNTIME_ERROR';

export class ExitCodeClassifierService {
  public classify(exitCode: number, timedOut: boolean, oomKilled: boolean): JudgeVerdict {
    if (timedOut) return 'TLE';
    if (oomKilled || exitCode === 137) return 'MLE';
    if (exitCode === 139) return 'SIGSEGV';
    if (exitCode === 0) return 'OK';
    return 'RUNTIME_ERROR';
  }
}
