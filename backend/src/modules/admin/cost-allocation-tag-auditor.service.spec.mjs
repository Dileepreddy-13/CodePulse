import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'cost-allocation-tag-auditor.service.ts'), 'utf8');

describe('CostAllocationTagAuditorService (Node verification)', () => {
  it('uses hasOwnProperty and typeof string checks on safeTags', () => {
    assert.ok(source.includes('Object.prototype.hasOwnProperty.call(safeTags, req)'));
    assert.ok(source.includes("typeof value !== 'string'"));
  });
});
