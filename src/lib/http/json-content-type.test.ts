import { describe, expect, it } from 'vitest';
import { requireJsonContentType } from './json-content-type';

describe('requireJsonContentType (#8472)', () => {
  it('accepts application/json with charset and rejects non-JSON mutating requests with HTTP 415', () => {
    expect(requireJsonContentType('POST', 'application/json; charset=utf-8').statusCode).toBe(200);
    expect(requireJsonContentType('GET', null).statusCode).toBe(200);
    expect(requireJsonContentType('PATCH', 'text/plain').statusCode).toBe(415);
    expect(requireJsonContentType('PUT', null).statusCode).toBe(415);
  });
});
