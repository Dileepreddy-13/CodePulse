import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EulerTourFlattenerService } from './euler-tour-flattener.service.ts';

describe('EulerTourFlattenerService (GRAPH-ENG-08)', () => {
  it('verifies ancestor-descendant relationships in O(1) using Euler intervals', () => {
    const svc = new EulerTourFlattenerService();
    const intervals = svc.flatten({ root: ['a', 'b'], a: ['c'] }, 'root');
    assert.strictEqual(svc.isAncestor(intervals, 'root', 'c'), true);
    assert.strictEqual(svc.isAncestor(intervals, 'a', 'c'), true);
    assert.strictEqual(svc.isAncestor(intervals, 'b', 'c'), false);
  });
});
