/**
 * Battle Spectate allowSpectators Flag Guard (Issue #8498)
 */

export function authorizeBattleSpectate(
  room: { id: string; allowSpectators: boolean } | null | undefined,
): { allowed: boolean; statusCode: 200 | 403 | 404; error?: string } {
  if (!room) {
    return { allowed: false, statusCode: 404, error: 'Battle room not found' };
  }
  if (!room.allowSpectators) {
    return { allowed: false, statusCode: 403, error: 'Spectating is disabled for this battle' };
  }
  return { allowed: true, statusCode: 200 };
}
