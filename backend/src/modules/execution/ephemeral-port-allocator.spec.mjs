import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EphemeralPortAllocatorService } from './ephemeral-port-allocator.service.ts';

describe('EphemeralPortAllocatorService (EXEC-SANDBOX-09)', () => {
  it('allocates unique ports and recycles released ones', () => {
    const alloc = new EphemeralPortAllocatorService(3000, 3001);
    assert.strictEqual(alloc.allocate(), 3000);
    assert.strictEqual(alloc.allocate(), 3001);
    assert.strictEqual(alloc.allocate(), null);
    alloc.release(3000);
    assert.strictEqual(alloc.allocate(), 3000);
  });
});
