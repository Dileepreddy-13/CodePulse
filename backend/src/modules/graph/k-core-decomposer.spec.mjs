import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { KCoreDecomposerService } from './k-core-decomposer.service.ts';

describe('KCoreDecomposerService (GRAPH-ENG-07)', () => {
  it('peels peripheral degree-1 nodes while preserving dense 2-core triangle', () => {
    const svc = new KCoreDecomposerService();
    const core = svc.extractKCore(
      {
        a: ['b', 'c'],
        b: ['a', 'c'],
        c: ['a', 'b', 'leaf'],
        leaf: ['c'],
      },
      2,
    );
    assert.deepStrictEqual(core, ['a', 'b', 'c']);
  });
});
