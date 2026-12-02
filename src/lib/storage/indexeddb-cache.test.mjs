import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  IndexedDBCache,
  MAX_MUTATION_RETRIES,
  isRetryableMutation,
} from './indexeddb-cache.ts';

describe('IndexedDBCache Dead-Letter & Retry Cap (Issue #7562)', () => {
  it('promotes FAILED mutations to DEAD_LETTER after MAX_MUTATION_RETRIES and stops retrying', async () => {
    const cache = new IndexedDBCache();
    const mut = await cache.enqueueMutation('SUBMIT_SOLUTION', {
      problemId: 'prob-retry-cap',
      code: 'return 1;',
      language: 'typescript',
      clientTimestamp: Date.now(),
    });

    for (let i = 1; i < MAX_MUTATION_RETRIES; i++) {
      await cache.updateMutationStatus(mut.id, 'FAILED', `HTTP 503 attempt ${i}`);
      const pending = await cache.getPendingMutations();
      const current = pending.find((m) => m.id === mut.id);
      assert.ok(current);
      assert.equal(current.status, 'FAILED');
      assert.equal(current.retryCount, i);
      assert.equal(isRetryableMutation(current), true);
    }

    // Final failure hits MAX_MUTATION_RETRIES -> DEAD_LETTER
    await cache.updateMutationStatus(mut.id, 'FAILED', `HTTP 503 attempt ${MAX_MUTATION_RETRIES}`);

    const pendingAfterCap = await cache.getPendingMutations();
    assert.equal(pendingAfterCap.some((m) => m.id === mut.id), false);

    const deadLetters = await cache.getDeadLetterMutations();
    const quarantined = deadLetters.find((m) => m.id === mut.id);
    assert.ok(quarantined);
    assert.equal(quarantined.status, 'DEAD_LETTER');
    assert.equal(quarantined.retryCount, MAX_MUTATION_RETRIES);
    assert.equal(isRetryableMutation(quarantined), false);
  });

  it('excludes explicitly DEAD_LETTERed mutations (e.g. non-retryable 4xx)', async () => {
    const cache = new IndexedDBCache();
    const mut = await cache.enqueueMutation('SUBMIT_SOLUTION', {
      problemId: 'prob-422-guard',
      code: 'bad()',
      language: 'typescript',
      clientTimestamp: Date.now(),
    });

    await cache.updateMutationStatus(mut.id, 'DEAD_LETTER', 'Server returned HTTP 422');

    const pending = await cache.getPendingMutations();
    assert.equal(pending.some((m) => m.id === mut.id), false);

    const deadLetters = await cache.getDeadLetterMutations();
    assert.equal(
      deadLetters.some((m) => m.id === mut.id && m.status === 'DEAD_LETTER'),
      true,
    );
  });
});
