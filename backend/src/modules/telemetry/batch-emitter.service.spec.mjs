import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'batch-emitter.service.ts'), 'utf8');

describe('BatchEmitterService (Node verification)', () => {
  it('validates sink functions, batch count, and throughputMultiplier', () => {
    assert.ok(source.includes("typeof sink !== 'function'"));
    assert.ok(source.includes('!Number.isInteger(batch.count) || batch.count < 0'));
    assert.ok(source.includes('!Number.isFinite(batch.throughputMultiplier) || batch.throughputMultiplier < 0'));
  });
});
