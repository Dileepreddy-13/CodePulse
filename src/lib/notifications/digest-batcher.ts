export const DEFAULT_DIGEST_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export interface NotificationEvent {
  recipientId: string;
  type: string;
  entityId: string;
  actorId: string;
  timestampMs: number;
}

export interface NotificationDigestEntry {
  recipientId: string;
  type: string;
  entityId: string;
  count: number;
  actors: string[];
  firstEventAtMs: number;
  lastEventAtMs: number;
}

/**
 * Collapses repeated notifications sharing `(recipientId, type, entityId)` within
 * `windowMs` (default 5 minutes) into a single digest entry while preserving event
 * counts and unique actors. Events arriving after the window resets start a new digest.
 */
export function batchNotificationsIntoDigests(
  events: NotificationEvent[],
  windowMs: number = DEFAULT_DIGEST_WINDOW_MS,
): NotificationDigestEntry[] {
  const safeWindow = Math.max(1, windowMs);
  const ordered = [...events].sort((a, b) => a.timestampMs - b.timestampMs);

  const digests: NotificationDigestEntry[] = [];
  const activeByKey = new Map<string, NotificationDigestEntry>();

  for (const event of ordered) {
    const key = `${event.recipientId}::${event.type}::${event.entityId}`;
    const active = activeByKey.get(key);

    if (active && event.timestampMs - active.firstEventAtMs <= safeWindow) {
      active.count += 1;
      active.lastEventAtMs = event.timestampMs;
      if (!active.actors.includes(event.actorId)) {
        active.actors.push(event.actorId);
      }
      continue;
    }

    const entry: NotificationDigestEntry = {
      recipientId: event.recipientId,
      type: event.type,
      entityId: event.entityId,
      count: 1,
      actors: [event.actorId],
      firstEventAtMs: event.timestampMs,
      lastEventAtMs: event.timestampMs,
    };
    activeByKey.set(key, entry);
    digests.push(entry);
  }

  return digests;
}
