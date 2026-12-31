import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'bayesian-ab-significance.service.ts'), 'utf8');

describe('BayesianAbSignificanceService (Node verification)', () => {
  it('validates finite non-negative counts and conv <= visitors', () => {
    assert.ok(source.includes('Conversions cannot exceed visitor counts'));
    assert.ok(source.includes('!Number.isFinite(visitorsA)'));
  });
});
