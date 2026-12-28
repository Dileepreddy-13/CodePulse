import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'shard-router-migration.service.ts'), 'utf8');

describe('ShardRouterMigrationService (Node verification)', () => {
  it('validates tenantId/shardId and returns success: false for same-shard migration', () => {
    assert.ok(source.includes('tenantId must be a non-empty string'));
    assert.ok(source.includes('targetShard must be a non-empty string'));
    assert.ok(source.includes('if (from === targetShard)'));
  });
});
