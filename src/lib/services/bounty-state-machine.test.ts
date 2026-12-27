import { describe, expect, it } from 'vitest';
import {
  BountyStateMachine,
  IllegalBountyTransitionError,
} from './bounty-state-machine';

describe('BountyStateMachine (#8531)', () => {
  it('allows valid lifecycle transitions and emits audit events', () => {
    const sm = new BountyStateMachine();
    expect(sm.transition('b1', 'open', 'claimed', 'u1').status).toBe('claimed');
    expect(sm.transition('b1', 'claimed', 'submitted', 'u1').status).toBe('submitted');
    expect(sm.transition('b1', 'submitted', 'verified', 'admin').status).toBe('verified');
    expect(sm.transition('b1', 'verified', 'paid', 'admin').status).toBe('paid');
    expect(sm.getAuditEvents()).toHaveLength(4);
  });

  it('rejects illegal transitions with HTTP 409 error', () => {
    const sm = new BountyStateMachine();
    try {
      sm.transition('b1', 'open', 'paid', 'attacker');
      throw new Error('Expected IllegalBountyTransitionError');
    } catch (err) {
      expect(err).toBeInstanceOf(IllegalBountyTransitionError);
      expect((err as IllegalBountyTransitionError).statusCode).toBe(409);
    }
    expect(() => sm.transition('b1', 'paid', 'open', 'admin')).toThrow(
      IllegalBountyTransitionError,
    );
  });
});
