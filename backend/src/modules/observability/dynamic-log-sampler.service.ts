import { randomInt } from 'node:crypto';

export class DynamicLogSamplerService {
  public shouldSample(logLevel: 'INFO' | 'WARN' | 'ERROR', logsPerSec: number): boolean {
    if (logLevel === 'ERROR') return true; // Never drop errors

    if (logsPerSec > 1000) {
      return randomInt(0, 10) === 0; // 10% sampling
    } else if (logsPerSec > 500) {
      return randomInt(0, 2) === 0; // 50% sampling
    }

    return true; // 100% logging under normal volume
  }
}
