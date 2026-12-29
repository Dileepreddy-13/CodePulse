import { describe, expect, it } from 'vitest';
import {
  InvalidBooleanParamError,
  parseStrictBooleanQueryParam,
} from './boolean-query-param';

describe('parseStrictBooleanQueryParam (#8502)', () => {
  it('parses true/false/1/0 and throws 400 error on invalid strings like maybe', () => {
    expect(parseStrictBooleanQueryParam('includeForks', 'true')).toBe(true);
    expect(parseStrictBooleanQueryParam('includeForks', '1')).toBe(true);
    expect(parseStrictBooleanQueryParam('includeForks', 'false')).toBe(false);
    expect(parseStrictBooleanQueryParam('includeForks', '0')).toBe(false);
    expect(parseStrictBooleanQueryParam('includeForks', undefined, false)).toBe(false);
    expect(() => parseStrictBooleanQueryParam('includeForks', 'maybe')).toThrow(
      InvalidBooleanParamError,
    );
  });
});
