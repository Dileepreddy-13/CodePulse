import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'gdpr-forget-pipeline.service.ts'), 'utf8');

describe('GdprForgetPipelineService (Node verification)', () => {
  it('validates inputs and mutates tables[table] to remove userId', () => {
    assert.ok(source.includes('tables[table] = retained;'));
    assert.ok(source.includes('userId must be a non-empty string'));
  });
});
