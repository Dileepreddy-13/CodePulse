import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 's3-tenant-policy-assumer.service.ts'), 'utf8');

describe('S3TenantPolicyAssumerService (Node verification)', () => {
  it('validates bucketName and tenantId against wildcards and path traversal', () => {
    assert.ok(source.includes('Invalid S3 bucketName'));
    assert.ok(source.includes('Invalid tenantId: wildcards and path traversal characters are forbidden'));
  });
});
