import { BadRequestException } from '@nestjs/common';
import { AuditRecord } from '../../types/tenancy';

export class ComplianceAuditExporter {
  serializeToParquetBatch(records: AuditRecord[]): { batchId: string; rowCount: number; s3Key: string; schemaVersion: string } {
    if (!Array.isArray(records) || records.length === 0) {
      throw new BadRequestException('Audit batch cannot be empty');
    }
    const tenantId = records[0]?.tenantId;
    if (typeof tenantId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(tenantId)) {
      throw new BadRequestException('Invalid tenantId in audit batch');
    }
    if (records.some((r) => !r || r.tenantId !== tenantId)) {
      throw new BadRequestException('Audit batch cannot mix records from multiple tenants');
    }

    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const s3Key = `audit-logs/tenant=${tenantId}/year=${year}/month=${month}/batch_${Date.now()}.parquet`;

    return {
      batchId: `batch_${Date.now()}_${records.length}`,
      rowCount: records.length,
      s3Key,
      schemaVersion: '1.2.0'
    };
  }

  filterRecordsByCompliance(records: AuditRecord[], allowedActionPrefixes: string[]): AuditRecord[] {
    if (!Array.isArray(records) || !Array.isArray(allowedActionPrefixes) || allowedActionPrefixes.length === 0) {
      return [];
    }
    return records.filter(
      (r) => r && typeof r.action === 'string' && allowedActionPrefixes.some((prefix) => r.action.startsWith(prefix)),
    );
  }
}
