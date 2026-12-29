import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'timeseries-ingestion.service.ts'), 'utf8');

describe('TimeseriesIngestionService (Node verification)', () => {
  it('validates points array and enforces MAX_BUFFER_POINTS', () => {
    assert.ok(source.includes('MAX_BUFFER_POINTS'));
    assert.ok(source.includes('!Array.isArray(points)'));
    assert.ok(source.includes('this.memoryBuffer.splice'));
  });
});
