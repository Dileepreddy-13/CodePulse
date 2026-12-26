import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DeltaSnapshotCompactorService } from './delta-snapshot-compactor.service.ts';

describe('DeltaSnapshotCompactorService (CACHE-SYS-18)', () => {
  it('applies SET and DEL deltas deterministically onto base snapshot', () => {
    const compactor = new DeltaSnapshotCompactorService();
    const out = compactor.compact({ a: 1, b: 2 }, [
      { type: 'DEL', key: 'a' },
      { type: 'SET', key: 'c', value: 3 },
    ]);
    assert.deepStrictEqual(out, { b: 2, c: 3 });
  });
});
