import { describe, expect, it } from 'vitest';
import { authorizeBattleSpectate } from './spectate-guard';

describe('authorizeBattleSpectate (#8498)', () => {
  it('returns 404 when missing, 403 when spectating disabled, and 200 when enabled', () => {
    expect(authorizeBattleSpectate(null).statusCode).toBe(404);
    expect(authorizeBattleSpectate({ id: 'b1', allowSpectators: false }).statusCode).toBe(403);
    expect(authorizeBattleSpectate({ id: 'b1', allowSpectators: true }).statusCode).toBe(200);
  });
});
