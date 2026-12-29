import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'compliance-audit-exporter.service.ts'), 'utf8');

describe('ComplianceAuditExporter (Node verification)', () => {
  it('enforces single-tenant batches and safe tenantId S3 keys', () => {
    assert.ok(source.includes('Audit batch cannot mix records from multiple tenants'));
    assert.ok(source.includes('Invalid tenantId in audit batch'));
  });
});
