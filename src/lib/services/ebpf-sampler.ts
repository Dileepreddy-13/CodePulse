/**
 * Configurable eBPF Observability Event Sampler (Issue #8546)
 */

export interface EbpfSamplerStats {
  samplingRate: number;
  received: number;
  sampled: number;
  dropped: number;
}

export class EbpfEventSampler<T = unknown> {
  private samplingRate: number;
  private received = 0;
  private sampled = 0;
  private dropped = 0;
  private readonly randomFn: () => number;

  constructor(samplingRate = 1.0, randomFn: () => number = Math.random) {
    this.samplingRate = EbpfEventSampler.validateRate(samplingRate);
    this.randomFn = randomFn;
  }

  private static validateRate(rate: number): number {
    if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
      throw new RangeError(`Sampling rate must be between 0.0 and 1.0, received ${rate}`);
    }
    return rate;
  }

  setSamplingRate(rate: number): void {
    this.samplingRate = EbpfEventSampler.validateRate(rate);
  }

  shouldSample(_event?: T): boolean {
    this.received += 1;
    if (this.samplingRate === 0) {
      this.dropped += 1;
      return false;
    }
    if (this.samplingRate === 1 || this.randomFn() < this.samplingRate) {
      this.sampled += 1;
      return true;
    }
    this.dropped += 1;
    return false;
  }

  filterBatch(events: T[]): T[] {
    return events.filter((event) => this.shouldSample(event));
  }

  getStats(): EbpfSamplerStats {
    return {
      samplingRate: this.samplingRate,
      received: this.received,
      sampled: this.sampled,
      dropped: this.dropped,
    };
  }

  resetStats(): void {
    this.received = 0;
    this.sampled = 0;
    this.dropped = 0;
  }
}
