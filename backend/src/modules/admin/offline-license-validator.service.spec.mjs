import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'offline-license-validator.service.ts'), 'utf8');

describe('OfflineLicenseValidatorService (Node verification)', () => {
  it('uses timingSafeEqual and finite validUntil/maxSeats checks', () => {
    assert.ok(source.includes('crypto.timingSafeEqual'));
    assert.ok(source.includes('!Number.isFinite(license.validUntil)'));
    assert.ok(source.includes('!Number.isInteger(maxSeats) || maxSeats <= 0'));
  });
});
