/**
 * Cgroup Pids.Max Fork-Bomb Protector [EXEC-SANDBOX-14]
 * Enforces strict upper bounds on concurrent processes/threads inside a sandbox.
 */
export class ForkBombPidsGuardService {
  private readonly defaultMaxPids: number;

  constructor(defaultMaxPids = 64) {
    this.defaultMaxPids = defaultMaxPids;
  }

  public isWithinPidBudget(activePids: number, limit = this.defaultMaxPids): boolean {
    return activePids >= 0 && activePids <= limit;
  }
}
