import { describe, expect, it } from 'vitest';
import {
  batchNotificationsIntoDigests,
  DEFAULT_DIGEST_WINDOW_MS,
} from './digest-batcher';

describe('batchNotificationsIntoDigests', () => {
  it('collapses repeated events within the 5-minute window and preserves counts', () => {
    const base = 1_700_000_000_000;
    const digests = batchNotificationsIntoDigests([
      { recipientId: 'u1', type: 'STAR', entityId: 'repo-1', actorId: 'a1', timestampMs: base },
      { recipientId: 'u1', type: 'STAR', entityId: 'repo-1', actorId: 'a2', timestampMs: base + 60_000 },
      { recipientId: 'u1', type: 'STAR', entityId: 'repo-1', actorId: 'a1', timestampMs: base + 120_000 },
    ]);

    expect(digests).toHaveLength(1);
    expect(digests[0]).toMatchObject({
      recipientId: 'u1',
      type: 'STAR',
      entityId: 'repo-1',
      count: 3,
      actors: ['a1', 'a2'],
      firstEventAtMs: base,
      lastEventAtMs: base + 120_000,
    });
  });

  it('resets and creates a new digest entry after the collapse window elapses', () => {
    const base = 1_700_000_000_000;
    const digests = batchNotificationsIntoDigests(
      [
        { recipientId: 'u1', type: 'LIKE', entityId: 'post-1', actorId: 'a1', timestampMs: base },
        {
          recipientId: 'u1',
          type: 'LIKE',
          entityId: 'post-1',
          actorId: 'a2',
          timestampMs: base + DEFAULT_DIGEST_WINDOW_MS + 1,
        },
      ],
      DEFAULT_DIGEST_WINDOW_MS,
    );

    expect(digests).toHaveLength(2);
    expect(digests[0].count).toBe(1);
    expect(digests[1].count).toBe(1);
  });

  it('keeps distinct recipients, types, and entities separated', () => {
    const base = 1_700_000_000_000;
    const digests = batchNotificationsIntoDigests([
      { recipientId: 'u1', type: 'STAR', entityId: 'repo-1', actorId: 'a1', timestampMs: base },
      { recipientId: 'u2', type: 'STAR', entityId: 'repo-1', actorId: 'a1', timestampMs: base },
      { recipientId: 'u1', type: 'COMMENT', entityId: 'repo-1', actorId: 'a1', timestampMs: base },
    ]);

    expect(digests).toHaveLength(3);
  });
});
