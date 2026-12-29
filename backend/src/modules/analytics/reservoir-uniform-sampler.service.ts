import { BadRequestException } from '@nestjs/common';
import { randomInt } from 'node:crypto';

/**
 * Algorithm-R Reservoir Uniform Sampler [ANALYTICS-ENG-18]
 * Maintains a uniformly random subset of size K over an arbitrarily long stream.
 */
export class ReservoirUniformSamplerService<T = unknown> {
  private readonly capacity: number;
  private readonly reservoir: T[] = [];
  private seen = 0;

  constructor(capacity = 100) {
    if (capacity < 1) throw new BadRequestException('Capacity must be >= 1');
    this.capacity = capacity;
  }

  public offer(item: T, randomUnit = randomInt(0, 1_000_000) / 1_000_000): void {
    this.seen += 1;
    if (this.reservoir.length < this.capacity) {
      this.reservoir.push(item);
      return;
    }
    const idx = Math.floor(randomUnit * this.seen);
    if (idx < this.capacity) {
      this.reservoir[idx] = item;
    }
  }

  public sample(): T[] {
    return [...this.reservoir];
  }
}
