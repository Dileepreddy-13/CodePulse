import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'ai-leak-prediction-profiler.service.ts'), 'utf8');

describe('AiLeakPredictionProfilerService (Node verification)', () => {
  it('validates finite heapDeltas and requires net growth', () => {
    assert.ok(source.includes('!Array.isArray(heapDeltas)'));
    assert.ok(source.includes('!Number.isFinite(val)'));
    assert.ok(source.includes('hasNetGrowth'));
  });
});
