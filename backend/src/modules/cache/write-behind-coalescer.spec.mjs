import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WriteBehindCoalescerService } from './write-behind-coalescer.service.ts';

describe('WriteBehindCoalescerService (CACHE-SYS-03)', () => {
  it('coalesces multiple writes to a key into a single dirty flush entry', () => {
    const wb = new WriteBehindCoalescerService();
    wb.write('k1', 1);
    wb.write('k1', 2);
    wb.write('k1', 3);
    const flushed = wb.flushDirty();
    assert.deepStrictEqual(flushed, [{ key: 'k1', value: 3 }]);
    assert.deepStrictEqual(wb.flushDirty(), []);
  });
});
