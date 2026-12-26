/**
 * Memory Cgroup Hard-Limit Validator [EXEC-SANDBOX-10]
 * Computes safe container memory + swap limits and validates against host capacity.
 */
export class MemoryCgroupLimiterService {
  private readonly hostAvailableMb: number;

  constructor(hostAvailableMb = 4096) {
    this.hostAvailableMb = hostAvailableMb;
  }

  public computeLimits(requestedMb: number): { memoryBytes: number; swapBytes: number; allowed: boolean } {
    if (requestedMb <= 0 || requestedMb > this.hostAvailableMb) {
      return { memoryBytes: 0, swapBytes: 0, allowed: false };
    }
    const bytes = requestedMb * 1024 * 1024;
    return { memoryBytes: bytes, swapBytes: bytes, allowed: true };
  }
}
