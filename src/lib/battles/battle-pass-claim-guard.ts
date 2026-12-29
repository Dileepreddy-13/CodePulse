/**
 * Battle Pass Tier Reward Claim Guard (Issue #8470)
 */

export function validateBattlePassTierClaim(input: {
  userXp: number;
  requiredXp: number;
  alreadyClaimed: boolean;
}): { allowed: boolean; statusCode: 200 | 400 | 409; error?: string } {
  if (input.alreadyClaimed) {
    return {
      allowed: false,
      statusCode: 409,
      error: 'Battle Pass tier reward has already been claimed',
    };
  }
  if (input.userXp < input.requiredXp) {
    return {
      allowed: false,
      statusCode: 400,
      error: `Insufficient XP (${input.userXp} < ${input.requiredXp})`,
    };
  }
  return { allowed: true, statusCode: 200 };
}
