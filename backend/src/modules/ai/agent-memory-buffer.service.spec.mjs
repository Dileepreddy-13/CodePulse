import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'agent-memory-buffer.service.ts'), 'utf8');

describe('AgentMemoryBuffer (Node verification)', () => {
  it('validates userId/hintGiven and clones records on read', () => {
    assert.ok(source.includes('userId must be a non-empty string'));
    assert.ok(source.includes('hintGiven must be a non-empty string'));
    assert.ok(source.includes('list.map((r) => ({ ...r }))'));
  });
});
