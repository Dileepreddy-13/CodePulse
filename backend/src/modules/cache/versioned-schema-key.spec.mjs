import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { VersionedSchemaKeyService } from './versioned-schema-key.service.ts';

describe('VersionedSchemaKeyService (CACHE-SYS-15)', () => {
  it('isolates cache namespaces across schema version bumps', () => {
    const builder = new VersionedSchemaKeyService();
    assert.strictEqual(builder.buildKey('profile', '42'), 'cp:v1:profile:42');
    builder.setSchemaVersion('profile', 2);
    assert.strictEqual(builder.buildKey('profile', '42'), 'cp:v2:profile:42');
  });
});
