import { NextResponse } from "next/server";

export interface OwnedFeedNotification {
  id: string;
  userId: string;
  read: boolean;
  readAt?: string | null;
}

export interface NotificationStore<
  T extends OwnedFeedNotification = OwnedFeedNotification,
> {
  findById: (id: string) => Promise<T | null>;
  markAsRead: (id: string, readAt: string) => Promise<T>;
}

export async function markFeedItemAsRead<T extends OwnedFeedNotification>(
  itemId: string,
  authenticatedUserId: string | null | undefined,
  store: NotificationStore<T>,
): Promise<NextResponse> {
  const userId = (authenticatedUserId ?? "").trim();
  if (!userId) {
    return NextResponse.json(
      { error: "Authentication required", code: "UNAUTHORIZED", status: 401 },
      { status: 401 },
    );
  }

  const trimmedId = itemId.trim();
  if (!trimmedId) {
    return NextResponse.json(
      { error: "Notification ID is required", code: "INVALID_ID", status: 400 },
      { status: 400 },
    );
  }

  const existing = await store.findById(trimmedId);
  if (!existing) {
    return NextResponse.json(
      {
        error: "Notification not found",
        code: "NOTIFICATION_NOT_FOUND",
        status: 404,
      },
      { status: 404 },
    );
  }

  if (existing.userId !== userId) {
    return NextResponse.json(
      {
        error: "Forbidden: cannot modify another user's feed item",
        code: "FORBIDDEN",
        status: 403,
      },
      { status: 403 },
    );
  }

  const updated = existing.read
    ? existing
    : await store.markAsRead(trimmedId, new Date().toISOString());

  return NextResponse.json({ success: true, item: updated }, { status: 200 });
}
