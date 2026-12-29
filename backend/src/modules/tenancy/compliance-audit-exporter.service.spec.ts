import { ComplianceAuditExporter } from './compliance-audit-exporter.service';

describe('ComplianceAuditExporter', () => {
  let exporter: ComplianceAuditExporter;

  beforeEach(() => {
    exporter = new ComplianceAuditExporter();
  });

  it('rejects mixed-tenant batches and traversal tenantIds', () => {
    expect(() =>
      exporter.serializeToParquetBatch([
        { tenantId: 't1', action: 'LOGIN' } as never,
        { tenantId: 't2', action: 'LOGIN' } as never,
      ]),
    ).toThrow('multiple tenants');

    expect(() =>
      exporter.serializeToParquetBatch([{ tenantId: '../other', action: 'LOGIN' } as never]),
    ).toThrow('Invalid tenantId');
  });

  it('exports single-tenant batches and filters safely', () => {
    const batch = exporter.serializeToParquetBatch([{ tenantId: 'tenant-1', action: 'AUTH_LOGIN' } as never]);
    expect(batch.rowCount).toBe(1);
    expect(batch.s3Key).toContain('tenant=tenant-1/');
    expect(exporter.filterRecordsByCompliance([{ tenantId: 'tenant-1', action: 'AUTH_LOGIN' } as never], ['AUTH_']).length).toBe(1);
  });
});
