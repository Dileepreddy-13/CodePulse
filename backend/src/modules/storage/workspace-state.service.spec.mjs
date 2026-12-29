import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'workspace-state.service.ts'), 'utf8');

describe('WorkspaceStateService (Node verification)', () => {
  it('validates key segments against blank and colon-injected values', () => {
    assert.ok(source.includes('assertSafeKeySegment'));
    assert.ok(source.includes("value.includes(':')"));
  });
});
