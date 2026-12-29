import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { InvertedPostingIndexService } from './inverted-posting-index.service.ts';

describe('InvertedPostingIndexService (SEARCH-IDX-04)', () => {
  it('intersects posting lists accurately for boolean AND queries', () => {
    const idx = new InvertedPostingIndexService();
    idx.addDocument('d1', ['rust', 'wasm']);
    idx.addDocument('d2', ['rust', 'tokio']);
    assert.deepStrictEqual(idx.queryAnd(['rust', 'wasm']), ['d1']);
    assert.deepStrictEqual(idx.queryAnd(['rust']), ['d1', 'd2']);
  });
});
