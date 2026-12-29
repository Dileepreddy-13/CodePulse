import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class GdprForgetPipelineService {
  private readonly logger = new Logger(GdprForgetPipelineService.name);

  public executeForgetCascade(userId: string, tables: Record<string, string[]>): { tablesPurged: number; anonymizedRecords: number } {
    if (typeof userId !== 'string' || userId.trim().length === 0) {
      throw new Error('userId must be a non-empty string');
    }
    if (!tables || typeof tables !== 'object' || Array.isArray(tables)) {
      throw new Error('tables must be a record mapping table names to user ID arrays');
    }

    let purged = 0;
    let anonymized = 0;

    for (const [table, records] of Object.entries(tables)) {
      if (!Array.isArray(records)) continue;
      const retained = records.filter((id) => id !== userId);
      const removedCount = records.length - retained.length;
      if (removedCount > 0) {
        tables[table] = retained;
        purged++;
        anonymized += removedCount;
      }
    }

    this.logger.log(`GDPR Erasure completed for ${userId}: ${purged} tables purged, ${anonymized} records scrubbed.`);
    return { tablesPurged: purged, anonymizedRecords: anonymized };
  }
}
