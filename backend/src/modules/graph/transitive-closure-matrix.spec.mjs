import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TransitiveClosureMatrixService } from './transitive-closure-matrix.service.ts';

describe('TransitiveClosureMatrixService (GRAPH-ENG-12)', () => {
  it('computes full transitive reachability across directed edges', () => {
    const tc = new TransitiveClosureMatrixService();
    const reach = tc.computeReachability(['admin', 'mod', 'user'], [
      ['admin', 'mod'],
      ['mod', 'user'],
    ]);
    assert.strictEqual(reach.admin.has('user'), true);
    assert.strictEqual(reach.user.has('admin'), false);
  });
});
