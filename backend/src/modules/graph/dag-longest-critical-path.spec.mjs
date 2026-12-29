import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DagLongestCriticalPathService } from './dag-longest-critical-path.service.ts';

describe('DagLongestCriticalPathService (GRAPH-ENG-14)', () => {
  it('computes critical path duration across parallel DAG branches', () => {
    const cp = new DagLongestCriticalPathService();
    const total = cp.longestPathDuration(
      { start: 2, fast: 3, slow: 10, end: 4 },
      { start: ['fast', 'slow'], fast: ['end'], slow: ['end'], end: [] },
    );
    assert.strictEqual(total, 16);
  });
});
