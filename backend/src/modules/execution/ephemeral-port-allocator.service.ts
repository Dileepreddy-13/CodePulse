/**
 * Ephemeral Sandbox Port Lease Allocator [EXEC-SANDBOX-09]
 * Allocates and recycles isolated host ports for concurrent container sandboxes.
 */
export class EphemeralPortAllocatorService {
  private readonly startPort: number;
  private readonly endPort: number;
  private readonly inUse = new Set<number>();

  constructor(startPort = 20000, endPort = 20100) {
    this.startPort = startPort;
    this.endPort = endPort;
  }

  public allocate(): number | null {
    for (let p = this.startPort; p <= this.endPort; p++) {
      if (!this.inUse.has(p)) {
        this.inUse.add(p);
        return p;
      }
    }
    return null;
  }

  public release(port: number): void {
    this.inUse.delete(port);
  }
}
