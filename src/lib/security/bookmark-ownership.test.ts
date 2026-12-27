import { describe, expect, it } from 'vitest';
import { authorizeBookmarkDelete } from './bookmark-ownership';

describe('Bookmark Delete Ownership (#8506)', () => {
  it('returns 404 when missing, 403 for non-owner, and 200 for owner', () => {
    expect(authorizeBookmarkDelete(null, 'u1').statusCode).toBe(404);
    expect(authorizeBookmarkDelete({ id: 'b1', userId: 'u2' }, 'u1').statusCode).toBe(403);
    expect(authorizeBookmarkDelete({ id: 'b1', userId: 'u1' }, 'u1').statusCode).toBe(200);
  });
});
