import { Injectable, Logger } from '@nestjs/common';

export interface CloudResource {
  id: string;
  type: 'CLUSTER' | 'DATABASE' | 'SANDBOX';
  lastActivityMinutesAgo: number;
  isPaused: boolean;
}

@Injectable()
export class FinopsIdleResourcePauserService {
  private readonly logger = new Logger(FinopsIdleResourcePauserService.name);

  public evaluateIdleResources(resources: CloudResource[], idleThresholdMinutes: number = 60): { pausedCount: number; resumedCount: number } {
    if (!Array.isArray(resources)) {
      throw new Error('resources must be an array');
    }
    if (!Number.isFinite(idleThresholdMinutes) || idleThresholdMinutes <= 0) {
      throw new Error('idleThresholdMinutes must be a positive finite number');
    }

    let pausedCount = 0;
    let resumedCount = 0;

    for (const r of resources) {
      if (!r || !Number.isFinite(r.lastActivityMinutesAgo) || r.lastActivityMinutesAgo < 0) {
        throw new Error(`Invalid lastActivityMinutesAgo for resource ${r?.id ?? '<unknown>'}`);
      }
      if (!r.isPaused && r.lastActivityMinutesAgo >= idleThresholdMinutes) {
        r.isPaused = true;
        pausedCount++;
        this.logger.log(`FinOps: Auto-paused idle resource ${r.id} (Idle for ${r.lastActivityMinutesAgo}m)`);
      } else if (r.isPaused && r.lastActivityMinutesAgo === 0) {
        r.isPaused = false;
        resumedCount++;
        this.logger.log(`FinOps: Resumed active resource ${r.id}`);
      }
    }

    return { pausedCount, resumedCount };
  }
}
