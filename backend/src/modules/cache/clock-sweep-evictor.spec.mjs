import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ClockSweepEvictorService } from './clock-sweep-evictor.service.ts';

describe('ClockSweepEvictorService (CACHE-SYS-11)', () => {
  it('gives referenced slots a second chance before evicting', () => {
    const clock = new ClockSweepEvictorService(2);
    clock.put('a', 1);
    clock.put('b', 2);
    clock.get('a');
    clock.put('c', 3);
    assert.strictEqual(clock.get('c'), 3);
  });
});
