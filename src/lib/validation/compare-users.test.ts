import { describe, expect, it } from 'vitest';
import { validateDistinctCompareUsers } from './compare-users';

describe('validateDistinctCompareUsers (#8479)', () => {
  it('returns 400 for missing or identical users and 200 for distinct users', () => {
    expect(validateDistinctCompareUsers('alice', 'bob')).toEqual({
      valid: true,
      statusCode: 200,
      user1: 'alice',
      user2: 'bob',
    });
    expect(validateDistinctCompareUsers('Alice', 'alice').statusCode).toBe(400);
    expect(validateDistinctCompareUsers('', 'bob').statusCode).toBe(400);
  });
});
