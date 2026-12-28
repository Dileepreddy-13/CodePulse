import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'sla-uptime-calculator.service.ts'), 'utf8');

describe('SlaUptimeCalculator (Node verification)', () => {
  it('validates finite totalMinutesInMonth and non-negative finite downtimeMinutes', () => {
    assert.ok(source.includes('!Number.isFinite(totalMinutesInMonth) || totalMinutesInMonth <= 0'));
    assert.ok(source.includes('!Number.isFinite(downtimeMinutes) || downtimeMinutes < 0'));
  });
});
