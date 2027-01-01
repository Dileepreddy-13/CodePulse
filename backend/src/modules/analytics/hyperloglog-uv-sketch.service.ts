import { createHash } from 'node:crypto';

/**
 * Probabilistic Unique-Visitor Sketch [ANALYTICS-ENG-08]
 * Estimates distinct element cardinality using register leading-zero statistics.
 */
export class HyperloglogUvSketchService {
  private readonly registers: Uint8Array;
  private readonly m: number;

  constructor(precisionBits = 6) {
    if (!Number.isInteger(precisionBits) || precisionBits < 4 || precisionBits > 16) {
      throw new Error('precisionBits must be an integer between 4 and 16');
    }
    this.m = 1 << precisionBits;
    this.registers = new Uint8Array(this.m);
  }

  public add(item: string): void {
    if (typeof item !== 'string' || item.length === 0) {
      throw new Error('item must be a non-empty string');
    }
    const hash = createHash('sha256').update(item).digest();
    const regIdx = hash.readUInt16BE(0) % this.m;
    const val = hash.readUInt32BE(2);
    const rho = Math.min(32, Math.clz32(val) + 1);
    if (rho > this.registers[regIdx]) {
      this.registers[regIdx] = rho;
    }
  }

  public estimate(): number {
    let sum = 0;
    let zeros = 0;
    for (const r of this.registers) {
      sum += Math.pow(2, -r);
      if (r === 0) zeros += 1;
    }
    const alpha = 0.7213 / (1 + 1.079 / this.m);
    const raw = (alpha * this.m * this.m) / sum;
    if (raw <= 2.5 * this.m && zeros > 0) {
      return Math.round(this.m * Math.log(this.m / zeros));
    }
    return Math.round(raw);
  }
}
