import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StdinStreamChunkerService } from './stdin-stream-chunker.service.ts';

describe('StdinStreamChunkerService (EXEC-SANDBOX-15)', () => {
  it('slices input buffer into exact chunkSize segments', () => {
    const chunker = new StdinStreamChunkerService();
    const chunks = chunker.chunkBuffer(Buffer.from('abcdefghij'), 4);
    assert.strictEqual(chunks.length, 3);
    assert.strictEqual(chunks[2].toString(), 'ij');
  });
});
