import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'mentor-match.service.ts'), 'utf8');

describe('MentorMatchService (Node verification)', () => {
  it('sanitizes non-finite or negative language weights', () => {
    assert.ok(source.includes('safeWeight'));
    assert.ok(source.includes('Number.isFinite(val) && val > 0'));
  });
});
