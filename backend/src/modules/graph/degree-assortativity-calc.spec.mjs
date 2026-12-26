import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DegreeAssortativityCalcService } from './degree-assortativity-calc.service.ts';

describe('DegreeAssortativityCalcService (GRAPH-ENG-18)', () => {
  it('computes accurate max and average node degrees', () => {
    const calc = new DegreeAssortativityCalcService();
    const stats = calc.summarizeDegrees({ a: ['b', 'c'], b: ['a'], c: ['a'] });
    assert.deepStrictEqual(stats, { nodeCount: 3, maxDegree: 2, avgDegree: 1.3333 });
  });
});
