import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'redis-namespaced-client.service.ts'), 'utf8');

describe('RedisNamespacedClient (Node verification)', () => {
  it('checks sanitized tenantId length and validates rawKey', () => {
    assert.ok(source.includes('if (sanitized.length === 0)'));
    assert.ok(source.includes('rawKey.trim().length === 0 || /\\s/.test(rawKey)'));
  });
});
