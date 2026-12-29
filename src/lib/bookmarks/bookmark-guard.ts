import { NextResponse } from "next/server";

export const ALLOWED_BOOKMARK_TYPES = [
  "repository",
  "challenge",
  "bounty",
  "developer",
  "post",
] as const;

export type BookmarkTargetType = (typeof ALLOWED_BOOKMARK_TYPES)[number];

export interface CreateBookmarkInput {
  userId: string;
  targetId: string;
  targetType: string;
}

export interface BookmarkRecord {
  id: string;
  userId: string;
  targetId: string;
  targetType: BookmarkTargetType;
  createdAt: string;
}

export interface BookmarkStore {
  exists: (
    userId: string,
    targetId: string,
    targetType: BookmarkTargetType,
  ) => Promise<boolean> | boolean;
  create: (input: {
    userId: string;
    targetId: string;
    targetType: BookmarkTargetType;
  }) => Promise<BookmarkRecord> | BookmarkRecord;
}

export async function createBookmarkSafely(
  input: CreateBookmarkInput,
  store: BookmarkStore,
): Promise<NextResponse> {
  const userId = input.userId.trim();
  const targetId = input.targetId.trim();
  const targetType = input.targetType.trim().toLowerCase();

  if (!userId || !targetId) {
    return NextResponse.json(
      {
        error: "userId and targetId are required",
        code: "INVALID_BOOKMARK_INPUT",
        status: 400,
      },
      { status: 400 },
    );
  }

  if (!ALLOWED_BOOKMARK_TYPES.includes(targetType as BookmarkTargetType)) {
    return NextResponse.json(
      {
        error: `Unsupported bookmark targetType "${input.targetType}"`,
        code: "INVALID_BOOKMARK_TYPE",
        status: 400,
      },
      { status: 400 },
    );
  }

  const normalizedType = targetType as BookmarkTargetType;
  const duplicate = await store.exists(userId, targetId, normalizedType);
  if (duplicate) {
    return NextResponse.json(
      {
        error: "Bookmark already exists",
        code: "BOOKMARK_CONFLICT",
        status: 409,
      },
      { status: 409 },
    );
  }

  const created = await store.create({
    userId,
    targetId,
    targetType: normalizedType,
  });

  return NextResponse.json({ success: true, bookmark: created }, { status: 201 });
}
