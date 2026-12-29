import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WriteThroughJournalService } from './write-through-journal.service.ts';

describe('WriteThroughJournalService (CACHE-SYS-13)', () => {
  it('does not update cache if backing store persistence fails', async () => {
    const wt = new WriteThroughJournalService();
    await assert.rejects(() =>
      wt.writeThrough('k', 'v1', async () => {
        throw new Error('DB down');
      }),
    );
    assert.strictEqual(wt.get('k'), undefined);

    await wt.writeThrough('k', 'v2', async () => {});
    assert.strictEqual(wt.get('k'), 'v2');
  });
});
