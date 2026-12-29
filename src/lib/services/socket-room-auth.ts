/**
 * Socket.io Room-Level Authorization Middleware (Issue #8524)
 */

export type RoomChannelRole = 'member' | 'spectator' | 'none';

export interface RoomAccessContext {
  userId: string;
  roomId: string;
  role: RoomChannelRole;
  allowSpectators?: boolean;
}

export interface RoomAuthDecision {
  allowed: boolean;
  error?: {
    code: 'UNAUTHORIZED_ROOM_JOIN' | 'SPECTATORS_DISABLED';
    roomId: string;
    message: string;
  };
}

export function authorizeRoomJoin(ctx: RoomAccessContext): RoomAuthDecision {
  if (!ctx.userId?.trim() || ctx.role === 'none') {
    return {
      allowed: false,
      error: {
        code: 'UNAUTHORIZED_ROOM_JOIN',
        roomId: ctx.roomId,
        message: `User is not authorized to join room "${ctx.roomId}"`,
      },
    };
  }

  if (ctx.role === 'spectator' && !ctx.allowSpectators) {
    return {
      allowed: false,
      error: {
        code: 'SPECTATORS_DISABLED',
        roomId: ctx.roomId,
        message: `Spectators are disabled for room "${ctx.roomId}"`,
      },
    };
  }

  return { allowed: true };
}
