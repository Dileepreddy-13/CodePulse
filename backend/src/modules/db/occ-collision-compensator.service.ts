import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';

@Injectable()
export class OccCollisionCompensatorService {
  public computeBackoff(attempt: number, baseMs = 50, maxMs = 1000): number {
    // Full jitter exponential backoff for OCC retries
    const exp = Math.floor(Math.min(maxMs, baseMs * Math.pow(2, attempt)));
    return exp > 0 ? randomInt(0, exp) : 0;
  }
}
