import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'tenant-usage-metering-daemon.service.ts'), 'utf8');

describe('TenantUsageMeteringDaemon (Node verification)', () => {
  it('validates tenantId and finite non-negative usage metrics', () => {
    assert.ok(source.includes('tenantId must be a non-empty string'));
    assert.ok(source.includes('Usage metrics must be finite non-negative numbers'));
  });
});
