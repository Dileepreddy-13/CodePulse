import { RetentionPurgeReport } from '../../types/tenancy';

export interface UserRecord {
  id: string;
  tenantId: string;
  lastActiveTimestamp: number;
  dataSizeMb: number;
}

export class GdprRetentionPurger {
  purgeInactiveRecords(tenantId: string, records: UserRecord[], retentionDays: number = 90): RetentionPurgeReport {
    if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new Error('tenantId must be a non-empty string');
    }
    if (!Array.isArray(records)) {
      throw new Error('records must be an array');
    }
    if (!Number.isFinite(retentionDays) || retentionDays < 0) {
      throw new Error('retentionDays must be a finite non-negative number');
    }

    const cutoffTimestamp = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    let recordsPurged = 0;
    let storageReclaimedMb = 0;

    for (const r of records) {
      if (
        r &&
        r.tenantId === tenantId &&
        Number.isFinite(r.lastActiveTimestamp) &&
        r.lastActiveTimestamp < cutoffTimestamp
      ) {
        recordsPurged++;
        if (Number.isFinite(r.dataSizeMb) && r.dataSizeMb > 0) {
          storageReclaimedMb += r.dataSizeMb;
        }
      }
    }

    return {
      tenantId,
      recordsEvaluated: records.length,
      recordsPurged,
      storageReclaimedMb: Number(storageReclaimedMb.toFixed(2)),
      status: 'completed'
    };
  }
}
