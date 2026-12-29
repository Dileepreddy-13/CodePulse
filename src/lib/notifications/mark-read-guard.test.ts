import { describe, expect, it, vi } from "vitest";
import { markFeedItemAsRead, OwnedFeedNotification } from "./mark-read-guard";

describe("mark-read-guard", () => {
  const item: OwnedFeedNotification = {
    id: "notif-1",
    userId: "user-a",
    read: false,
    readAt: null,
  };

  it("returns 404 when notification does not exist", async () => {
    const res = await markFeedItemAsRead("missing", "user-a", {
      findById: async () => null,
      markAsRead: vi.fn(),
    });
    expect(res.status).toBe(404);
  });

  it("returns 403 when notification belongs to another user", async () => {
    const markAsRead = vi.fn();
    const res = await markFeedItemAsRead("notif-1", "user-b", {
      findById: async () => item,
      markAsRead,
    });
    expect(res.status).toBe(403);
    expect(markAsRead).not.toHaveBeenCalled();
  });

  it("marks owned notification as read and returns 200", async () => {
    const markAsRead = vi.fn(async (id: string, readAt: string) => ({
      ...item,
      id,
      read: true,
      readAt,
    }));
    const res = await markFeedItemAsRead("notif-1", "user-a", {
      findById: async () => item,
      markAsRead,
    });
    expect(res.status).toBe(200);
    expect(markAsRead).toHaveBeenCalledTimes(1);
    expect(await res.json()).toMatchObject({
      success: true,
      item: { id: "notif-1", read: true },
    });
  });
});
