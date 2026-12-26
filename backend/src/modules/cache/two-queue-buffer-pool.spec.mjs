import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TwoQueueBufferPoolService } from './two-queue-buffer-pool.service.ts';

describe('TwoQueueBufferPoolService (CACHE-SYS-02)', () => {
  it('promotes re-accessed keys to hot LRU while isolating one-off scans', () => {
    const pool = new TwoQueueBufferPoolService(2, 2);
    pool.insert('hot', 'v-hot');
    pool.access('hot'); // promoted to LRU
    pool.insert('scan1', 's1');
    pool.insert('scan2', 's2');
    pool.insert('scan3', 's3'); // evicts scan1 from FIFO, hot untouched
    assert.strictEqual(pool.access('hot'), 'v-hot');
    assert.strictEqual(pool.access('scan1'), undefined);
  });
});
