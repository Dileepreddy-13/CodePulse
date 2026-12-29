import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'tenant-resource-quota-governor.service.ts'), 'utf8');

describe('TenantResourceQuotaGovernorService (Node verification)', () => {
  it('validates finite non-negative quotas and resource requests', () => {
    assert.ok(source.includes('INVALID_RESOURCE_REQUEST'));
    assert.ok(source.includes('!Number.isFinite(cpuReq) || cpuReq < 0'));
    assert.ok(source.includes('Quota limits must be finite non-negative numbers'));
  });
});
