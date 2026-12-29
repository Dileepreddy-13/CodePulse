/**
 * Raid Battle Max Participant Capacity Guard (Issue #8499)
 */

export class RaidRoomFullError extends Error {
  public readonly statusCode = 409;
  constructor(roomId: string, maxParticipants: number) {
    super(`Raid battle room "${roomId}" is full (max ${maxParticipants} participants)`);
    this.name = 'RaidRoomFullError';
  }
}

export function tryJoinRaidRoom(
  room: { id: string; participants: string[]; maxParticipants: number },
  userId: string,
): { joined: boolean; participants: string[] } {
  if (room.participants.includes(userId)) {
    return { joined: true, participants: [...room.participants] };
  }
  if (room.participants.length >= room.maxParticipants) {
    throw new RaidRoomFullError(room.id, room.maxParticipants);
  }
  return { joined: true, participants: [...room.participants, userId] };
}
