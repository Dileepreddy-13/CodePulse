import { describe, expect, it } from 'vitest';
import { resolveBattleRoomByCode } from './room-code-validator';

describe('resolveBattleRoomByCode (#8471)', () => {
  it('normalizes valid codes to uppercase, returns 400 for malformed, and 404 for missing', () => {
    const rooms = new Map([['ABC123', { id: 'r1' }]]);
    expect(resolveBattleRoomByCode(' abc123 ', rooms)).toEqual({
      statusCode: 200,
      room: { id: 'r1' },
      code: 'ABC123',
    });
    expect(resolveBattleRoomByCode('bad!', rooms).statusCode).toBe(400);
    expect(resolveBattleRoomByCode('XYZ999', rooms).statusCode).toBe(404);
  });
});
