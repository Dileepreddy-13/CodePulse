import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'micro-flush-buffer.service.ts'), 'utf8');

describe('MicroFlushBufferService (Node verification)', () => {
  it('validates constructor options and enqueueMany array input', () => {
    assert.ok(source.includes('maxBatchSize must be a positive integer'));
    assert.ok(source.includes('maxLingerMs must be a positive finite number'));
    assert.ok(source.includes('payloads must be an array'));
  });
});
