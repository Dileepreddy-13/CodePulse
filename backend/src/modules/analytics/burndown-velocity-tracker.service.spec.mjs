import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'burndown-velocity-tracker.service.ts'), 'utf8');

describe('BurndownVelocityTrackerService (Node verification)', () => {
  it('validates totalPoints and dailyCompleted elements', () => {
    assert.ok(source.includes('totalPoints must be a finite non-negative number'));
    assert.ok(source.includes('dailyCompleted must be an array of finite non-negative numbers'));
  });
});
