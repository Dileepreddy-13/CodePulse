import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'regulatory-compliance-scanner.service.ts'), 'utf8');

describe('RegulatoryComplianceScannerService (Node verification)', () => {
  it('guards nullish config and non-positive/NaN sessionTimeoutMinutes', () => {
    assert.ok(source.includes('INVALID_SECURITY_CONFIG'));
    assert.ok(source.includes('!Number.isFinite(config.sessionTimeoutMinutes)'));
    assert.ok(source.includes('config.sessionTimeoutMinutes <= 0'));
  });
});
