/**
 * Deterministic Xorshift32 PRNG Seeder [EXEC-SANDBOX-08]
 * Generates reproducible pseudo-random sequences for deterministic judge testcases.
 */
export class DeterministicRngSeederService {
  private state: number;

  constructor(seed = 2463534242) {
    this.state = seed === 0 ? 1 : seed >>> 0;
  }

  public nextUint32(): number {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state;
  }

  public nextInt(minInclusive: number, maxExclusive: number): number {
    const span = maxExclusive - minInclusive;
    return minInclusive + (this.nextUint32() % span);
  }
}
