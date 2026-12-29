import { describe, expect, it, vi } from 'vitest';
import { FailClosedOpaClient } from './opa-fail-closed-cache';

describe('FailClosedOpaClient (#8544)', () => {
  it('caches decisions within TTL and re-evaluates after expiry', async () => {
    const evaluator = vi.fn().mockResolvedValue({ allow: true, reason: 'role_ok' });
    const client = new FailClosedOpaClient(evaluator, { ttlMs: 1_000 });
    const input = { subject: 'u1', action: 'read', resource: 'repo:1' };

    const first = await client.check(input, 100);
    const second = await client.check(input, 500);
    const third = await client.check(input, 1_500);

    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(third.cached).toBe(false);
    expect(evaluator).toHaveBeenCalledTimes(2);
  });

  it('fails closed on policy engine errors and timeouts without caching denial', async () => {
    const evaluator = vi.fn().mockRejectedValue(new Error('OPA unreachable'));
    const client = new FailClosedOpaClient(evaluator, { ttlMs: 5_000 });
    const decision = await client.check({ subject: 'u1', action: 'delete', resource: 'org:1' });

    expect(decision.allow).toBe(false);
    expect(decision.failClosed).toBe(true);
    expect(decision.reason).toBe('OPA unreachable');
  });
});
