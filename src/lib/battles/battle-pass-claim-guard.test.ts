import { describe, expect, it } from 'vitest';
import { validateBattlePassTierClaim } from './battle-pass-claim-guard';

describe('validateBattlePassTierClaim (#8470)', () => {
  it('returns 409 when already claimed, 400 when XP insufficient, and 200 when eligible', () => {
    expect(validateBattlePassTierClaim({ userXp: 500, requiredXp: 300, alreadyClaimed: true }).statusCode).toBe(409);
    expect(validateBattlePassTierClaim({ userXp: 100, requiredXp: 300, alreadyClaimed: false }).statusCode).toBe(400);
    expect(validateBattlePassTierClaim({ userXp: 500, requiredXp: 300, alreadyClaimed: false }).statusCode).toBe(200);
  });
});
