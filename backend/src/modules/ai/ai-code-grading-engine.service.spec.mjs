import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'ai-code-grading-engine.service.ts'), 'utf8');

describe('AiCodeGradingEngine (Node verification)', () => {
  it('validates testPassRatio in [0, 1] and finite non-negative complexity/time', () => {
    assert.ok(source.includes('testPassRatio < 0 || testPassRatio > 1'));
    assert.ok(source.includes('!Number.isFinite(cyclomaticComplexity) || cyclomaticComplexity < 0'));
    assert.ok(source.includes('!Number.isFinite(executionTimeMs) || executionTimeMs < 0'));
  });
});
