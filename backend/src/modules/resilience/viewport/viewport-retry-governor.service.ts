import { randomInt } from 'node:crypto';

export class ViewportRetryGovernor {
  getRetryInterval(attempt: number, isCellular = false) {
    const base = isCellular ? 1500 : 1000;
    const capped = Math.min(attempt, 5);
    const delay = Math.pow(2, capped) * base;
    const jitter = randomInt(0, 200);
    return delay + jitter;
  }
}
