import { describe, expect, it } from 'vitest';
import { authorizeRoomJoin } from './socket-room-auth';

describe('Socket.io Room-Level Auth (#8524)', () => {
  it('allows members, rejects non-members, and checks spectator policy', () => {
    expect(authorizeRoomJoin({ userId: 'u1', roomId: 'b:1', role: 'member' })).toEqual({
      allowed: true,
    });

    const denied = authorizeRoomJoin({ userId: 'u2', roomId: 'b:1', role: 'none' });
    expect(denied.allowed).toBe(false);
    expect(denied.error?.code).toBe('UNAUTHORIZED_ROOM_JOIN');

    expect(
      authorizeRoomJoin({ userId: 'u3', roomId: 'b:1', role: 'spectator', allowSpectators: true })
        .allowed,
    ).toBe(true);
    expect(
      authorizeRoomJoin({ userId: 'u3', roomId: 'b:1', role: 'spectator', allowSpectators: false })
        .error?.code,
    ).toBe('SPECTATORS_DISABLED');
  });
});
