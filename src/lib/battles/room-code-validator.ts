/**
 * Battle Room Code Validation & Normalization (Issue #8471)
 */

const ROOM_CODE_RE = /^[A-Z0-9]{6,8}$/;

export function normalizeAndValidateRoomCode(rawCode: string | null | undefined): {
  valid: boolean;
  statusCode: 200 | 400;
  code?: string;
  error?: string;
} {
  const normalized = (rawCode ?? '').trim().toUpperCase();
  if (!ROOM_CODE_RE.test(normalized)) {
    return {
      valid: false,
      statusCode: 400,
      error: 'Battle room code must be 6-8 alphanumeric characters',
    };
  }
  return { valid: true, statusCode: 200, code: normalized };
}

export function resolveBattleRoomByCode<T>(
  rawCode: string | null | undefined,
  roomsByCode: ReadonlyMap<string, T>,
): { statusCode: 200 | 400 | 404; room?: T; code?: string; error?: string } {
  const check = normalizeAndValidateRoomCode(rawCode);
  if (!check.valid || !check.code) {
    return { statusCode: 400, error: check.error };
  }
  const room = roomsByCode.get(check.code);
  if (!room) {
    return { statusCode: 404, error: `Battle room "${check.code}" not found` };
  }
  return { statusCode: 200, room, code: check.code };
}
