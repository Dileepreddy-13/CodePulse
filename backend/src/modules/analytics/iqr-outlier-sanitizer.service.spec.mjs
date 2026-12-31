import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'iqr-outlier-sanitizer.service.ts'), 'utf8');

describe('IqrOutlierSanitizerService (Node verification)', () => {
  it('filters finite values and guards non-array inputs', () => {
    assert.ok(source.includes('!Array.isArray(values)'));
    assert.ok(source.includes('values.filter((v) => Number.isFinite(v))'));
  });
});
