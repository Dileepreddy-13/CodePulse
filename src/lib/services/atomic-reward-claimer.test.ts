import { describe, expect, it, vi } from 'vitest';
import {
  AtomicRewardClaimer,
  RewardAlreadyClaimedError,
} from './atomic-reward-claimer';

describe('AtomicRewardClaimer (#8530)', () => {
  it('allows exactly one winner under concurrent claim races and returns 409 for duplicates', async () => {
    const claimer = new AtomicRewardClaimer();
    const awardXp = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const settled = await Promise.allSettled([
      claimer.claim('u1', 'tier-5', 250, awardXp),
      claimer.claim('u1', 'tier-5', 250, awardXp),
      claimer.claim('u1', 'tier-5', 250, awardXp),
    ]);

    const fulfilled = settled.filter((s) => s.status === 'fulfilled');
    const rejected = settled.filter((s) => s.status === 'rejected') as PromiseRejectedResult[];

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);
    expect(rejected[0].reason).toBeInstanceOf(RewardAlreadyClaimedError);
    expect(rejected[0].reason.statusCode).toBe(409);
    expect(awardXp).toHaveBeenCalledTimes(1);
  });
});
