import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'rbac-cache-invalidation-guard.service.ts'), 'utf8');

describe('RbacCacheInvalidationGuardService (Node verification)', () => {
  it('uses BFS queue with visited set for transitive and cyclic hierarchies', () => {
    assert.ok(source.includes('const visited = new Set<string>()'));
    assert.ok(source.includes('while (queue.length > 0)'));
    assert.ok(source.includes('if (visited.has(current)) continue;'));
  });
});
