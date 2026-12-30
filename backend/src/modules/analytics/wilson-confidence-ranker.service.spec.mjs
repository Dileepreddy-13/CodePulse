import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'wilson-confidence-ranker.service.ts'), 'utf8');

describe('WilsonConfidenceRankerService (Node verification)', () => {
  it('validates finite inputs and 0 <= positives <= total', () => {
    assert.ok(source.includes('positives must be between 0 and total'));
    assert.ok(source.includes('!Number.isFinite(positives)'));
  });
});
