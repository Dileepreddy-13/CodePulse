import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HotkeyReplicationShifterService } from './hotkey-replication-shifter.service.ts';

describe('HotkeyReplicationShifterService (CACHE-SYS-16)', () => {
  it('fans out writes and distributes reads for marked hot keys', () => {
    const shifter = new HotkeyReplicationShifterService(3);
    assert.deepStrictEqual(shifter.writeTargets('normal'), ['normal']);
    shifter.markHot('celebrity');
    assert.strictEqual(shifter.writeTargets('celebrity').length, 3);
    assert.strictEqual(shifter.readTarget('celebrity', 1), 'celebrity#rep1');
  });
});
