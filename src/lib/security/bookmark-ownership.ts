/**
 * Bookmark Delete Ownership Guard (Issue #8506)
 */

export interface BookmarkRecord {
  id: string;
  userId: string;
}

export function authorizeBookmarkDelete(
  bookmark: BookmarkRecord | null | undefined,
  actorUserId: string,
): { allowed: boolean; statusCode: 200 | 403 | 404; error?: string } {
  if (!bookmark) {
    return { allowed: false, statusCode: 404, error: 'Bookmark not found' };
  }
  if (!actorUserId?.trim() || bookmark.userId !== actorUserId.trim()) {
    return { allowed: false, statusCode: 403, error: 'Forbidden: you do not own this bookmark' };
  }
  return { allowed: true, statusCode: 200 };
}
