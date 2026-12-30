export class DistributedBarrierCoordinator {
  private partiesCount: number;
  private arrived = new Set<string>();
  private readonly maxArrived = 10000;

  constructor(partiesCount: number) {
    this.partiesCount = partiesCount;
  }

  public arrive(participantId: string): boolean {
    if (!this.arrived.has(participantId) && this.arrived.size >= this.maxArrived) {
      const oldest = this.arrived.values().next().value;
      if (oldest !== undefined) this.arrived.delete(oldest);
    }
    this.arrived.add(participantId);
    return this.arrived.size >= this.partiesCount;
  }

  public isReady(): boolean {
    return this.arrived.size >= this.partiesCount;
  }

  public getArrivedCount(): number {
    return this.arrived.size;
  }

  public reset(): void {
    this.arrived.clear();
  }
}
