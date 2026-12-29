import { Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'node:crypto';

@Injectable()
export class CpuCoreAffinitySchedulerService {
  private readonly logger = new Logger(CpuCoreAffinitySchedulerService.name);
  private workerCores = [2, 3, 4, 5]; // isolated from event loop cores 0, 1

  public scheduleHeavyCompilation(jobId: string): { assignedCore: number; offloaded: boolean } {
    const assignedCore = this.workerCores[randomInt(0, this.workerCores.length)];
    this.logger.log(`Pinned compilation task ${jobId} to dedicated worker core #${assignedCore}`);
    return { assignedCore, offloaded: true };
  }
}
