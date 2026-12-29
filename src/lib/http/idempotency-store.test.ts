import { describe, expect, it, vi } from 'vitest';
import {
  IdempotencyConflictError,
  IdempotencyKeyStore,
} from './idempotency-store';

describe('IdempotencyKeyStore (#8517)', () => {
  it('replays cached response for duplicate keys within TTL and rejects mismatched payloads with 422', async () => {
    const store = new IdempotencyKeyStore<{ id: string }>();
    const handler = vi.fn().mockResolvedValue({ id: 'bounty-1' });

    const first = await store.execute('key-1', { amount: 100 }, handler, { ttlMs: 5_000, nowMs: 100 });
    const replay = await store.execute('key-1', { amount: 100 }, handler, { ttlMs: 5_000, nowMs: 2_000 });

    expect(first).toEqual({ response: { id: 'bounty-1' }, replayed: false });
    expect(replay).toEqual({ response: { id: 'bounty-1' }, replayed: true });
    expect(handler).toHaveBeenCalledTimes(1);

    try {
      await store.execute('key-1', { amount: 999 }, handler, { ttlMs: 5_000, nowMs: 2_500 });
      throw new Error('Expected IdempotencyConflictError');
    } catch (err) {
      expect(err).toBeInstanceOf(IdempotencyConflictError);
      expect((err as IdempotencyConflictError).statusCode).toBe(422);
    }
  });
});
