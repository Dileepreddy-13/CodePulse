import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Pareto8020ClassifierService } from './pareto-80-20-classifier.service.ts';

describe('Pareto8020ClassifierService (ANALYTICS-ENG-16)', () => {
  it('assigns A, B, and C tiers by cumulative contribution share', () => {
    const svc = new Pareto8020ClassifierService();
    const res = svc.classify([
      { id: 'heavy', value: 85 },
      { id: 'mid', value: 12 },
      { id: 'tail', value: 3 },
    ]);
    assert.deepStrictEqual(res, { heavy: 'A', mid: 'B', tail: 'C' });
  });
});
