import { describe, expect, it } from 'vitest';
import { decodeCursor, encodeCursor, paginateByCursor } from './cursor-pagination';

describe('Cursor-Based Pagination (#8518)', () => {
  const feed = [
    { id: '4', sortKey: '2026-12-26T04:00:00Z' },
    { id: '3', sortKey: '2026-12-26T03:00:00Z' },
    { id: '2', sortKey: '2026-12-26T02:00:00Z' },
    { id: '1', sortKey: '2026-12-26T01:00:00Z' },
  ];

  it('round-trips valid cursors and rejects invalid cursors safely', () => {
    const encoded = encodeCursor({ sortKey: '2026-12-26T03:00:00Z', id: '3' });
    expect(decodeCursor(encoded)).toEqual({ sortKey: '2026-12-26T03:00:00Z', id: '3' });
    expect(decodeCursor('not-valid-base64!!!')).toBeNull();
  });

  it('pages stably without duplicates or skips when new items are inserted', () => {
    const page1 = paginateByCursor(feed, { limit: 2 });
    expect(page1.items.map((i) => i.id)).toEqual(['4', '3']);
    expect(page1.hasMore).toBe(true);

    const updatedFeed = [{ id: '5', sortKey: '2026-12-26T05:00:00Z' }, ...feed];
    const page2 = paginateByCursor(updatedFeed, { cursor: page1.nextCursor, limit: 2 });
    expect(page2.items.map((i) => i.id)).toEqual(['2', '1']);
    expect(page2.hasMore).toBe(false);
    expect(page2.nextCursor).toBeNull();
  });
});
