/**
 * Atomic Battle Pass Reward Claim Guard (Issue #8530)
 */

export class RewardAlreadyClaimedError extends Error {
  public readonly statusCode = 409;
  constructor(userId: string, tierId: string) {
    super(`Battle Pass reward tier "${tierId}" already claimed by user "${userId}"`);
    this.name = 'RewardAlreadyClaimedError';
  }
}

export interface ClaimReceipt {
  userId: string;
  tierId: string;
  xpAwarded: number;
  claimedAt: string;
}

export class AtomicRewardClaimer {
  private readonly claimedKeys = new Set<string>();
  private readonly inFlightKeys = new Set<string>();

  private key(userId: string, tierId: string): string {
    return `${userId}::${tierId}`;
  }

  /**
   * Ensures concurrent claims for the same `(userId, tierId)` result in exactly
   * one success while duplicates fail with `RewardAlreadyClaimedError` (HTTP 409).
   */
  async claim(
    userId: string,
    tierId: string,
    xpAwarded: number,
    awardXp: (userId: string, xp: number) => Promise<void> | void,
  ): Promise<ClaimReceipt> {
    const claimKey = this.key(userId, tierId);
    if (this.claimedKeys.has(claimKey) || this.inFlightKeys.has(claimKey)) {
      throw new RewardAlreadyClaimedError(userId, tierId);
    }

    this.inFlightKeys.add(claimKey);
    try {
      await awardXp(userId, xpAwarded);
      this.claimedKeys.add(claimKey);
      return {
        userId,
        tierId,
        xpAwarded,
        claimedAt: new Date().toISOString(),
      };
    } finally {
      this.inFlightKeys.delete(claimKey);
    }
  }
}
