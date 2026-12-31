import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'pearson-metric-correlator.service.ts'), 'utf8');

describe('PearsonMetricCorrelatorService (Node verification)', () => {
  it('guards non-array inputs and non-finite elements', () => {
    assert.ok(source.includes('!Array.isArray(xs) || !Array.isArray(ys)'));
    assert.ok(source.includes('Correlation inputs must be finite numbers'));
  });
});
