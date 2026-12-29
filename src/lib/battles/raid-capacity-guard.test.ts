import { describe, expect, it } from 'vitest';
import { RaidRoomFullError, tryJoinRaidRoom } from './raid-capacity-guard';

describe('tryJoinRaidRoom (#8499)', () => {
  it('allows joins under capacity and throws 409 Conflict when room is full', () => {
    const under = tryJoinRaidRoom({ id: 'r1', participants: ['u1'], maxParticipants: 2 }, 'u2');
    expect(under.participants).toEqual(['u1', 'u2']);

    expect(() =>
      tryJoinRaidRoom({ id: 'r1', participants: ['u1', 'u2'], maxParticipants: 2 }, 'u3'),
    ).toThrow(RaidRoomFullError);
  });
});
