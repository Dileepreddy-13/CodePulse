import { describe, expect, it } from 'vitest';
import { parseTagsQueryParam, TooManyTagsError } from './tags-query-param';

describe('parseTagsQueryParam (#8490)', () => {
  it('trims, lowercases, deduplicates tags, and throws 400 when exceeding 10 tags', () => {
    expect(parseTagsQueryParam(' TypeScript, react , typescript , ')).toEqual([
      'typescript',
      'react',
    ]);
    expect(parseTagsQueryParam(null)).toEqual([]);

    const eleven = Array.from({ length: 11 }, (_, i) => `tag${i}`).join(',');
    expect(() => parseTagsQueryParam(eleven)).toThrow(TooManyTagsError);
  });
});
