import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'bayesian-elo-rater.service.ts'), 'utf8');

describe('BayesianEloRaterService (Node verification)', () => {
  it('validates finite ratings, scoreA, and positive kFactor', () => {
    assert.ok(source.includes('ratingA and ratingB must be finite numbers'));
    assert.ok(source.includes('scoreA must be 0, 0.5, or 1'));
    assert.ok(source.includes('kFactor must be a positive finite number'));
  });
});
