import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TopKHeavyHittersService } from './top-k-heavy-hitters.service.ts';

describe('TopKHeavyHittersService (ANALYTICS-ENG-09)', () => {
  it('retains dominant stream items within bounded K memory', () => {
    const hh = new TopKHeavyHittersService(2);
    for (let i = 0; i < 20; i++) hh.observe('hot-repo');
    for (let i = 0; i < 10; i++) hh.observe('warm-repo');
    for (let i = 0; i < 5; i++) hh.observe(`noise-${i}`);

    const top = hh.topKeys();
    assert.ok(top.includes('hot-repo'));
  });
});
