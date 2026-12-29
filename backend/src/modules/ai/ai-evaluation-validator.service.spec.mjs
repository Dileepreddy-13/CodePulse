import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'ai-evaluation-validator.service.ts'), 'utf8');

describe('AiEvaluationValidator (Node verification)', () => {
  it('validates integer test counts and uses fatal runtime error regex', () => {
    assert.ok(source.includes('!Number.isInteger(totalTests) || totalTests < 0'));
    assert.ok(source.includes('failedTests > totalTests'));
    assert.ok(source.includes('hasFatalRuntimeError'));
  });
});
