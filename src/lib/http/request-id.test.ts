import { describe, expect, it } from 'vitest';
import { attachRequestIdHeader, resolveRequestId } from './request-id';

describe('x-request-id middleware helper (#8473)', () => {
  it('propagates incoming x-request-id or generates a UUID and echoes it on response', () => {
    expect(resolveRequestId('req-incoming-42')).toBe('req-incoming-42');
    expect(resolveRequestId(null)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );

    const reqHeaders = new Headers({ 'x-request-id': 'trace-99' });
    const resHeaders = new Headers();
    const id = attachRequestIdHeader(reqHeaders, resHeaders);
    expect(id).toBe('trace-99');
    expect(resHeaders.get('x-request-id')).toBe('trace-99');
  });
});
