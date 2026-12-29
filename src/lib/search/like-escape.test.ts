import { describe, expect, it } from 'vitest';
import { buildSafeContainsLikePattern, escapeSqlLikePattern } from './like-escape';

describe('SQL ILIKE Wildcard Escaping (#8469)', () => {
  it('escapes %, _, and backslash to prevent unintended full-table matches', () => {
    expect(escapeSqlLikePattern('100%_test\\path')).toBe('100\\%\\_test\\\\path');
    expect(buildSafeContainsLikePattern('  %  ')).toBe('%\\%' + '%');
  });
});
