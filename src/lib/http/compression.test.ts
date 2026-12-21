import { describe, expect, it } from 'vitest';
import {
  compressApiPayload,
  mergeVaryAcceptEncoding,
  negotiateEncoding,
} from './compression';

describe('API response negotiated compression', () => {
  const largeJson = JSON.stringify({
    items: Array.from({ length: 80 }, (_, i) => ({
      id: i,
      name: `developer-${i}`,
      bio: 'Consistent open source contributor working on CodePulse analytics.',
    })),
  });

  it('prefers br over gzip and respects q=0 exclusions', () => {
    expect(negotiateEncoding('gzip, deflate, br')).toBe('br');
    expect(negotiateEncoding('gzip, br;q=0')).toBe('gzip');
    expect(negotiateEncoding('identity')).toBeNull();
    expect(negotiateEncoding(null)).toBeNull();
  });

  it('compresses large JSON payloads and sets Content-Encoding + Vary', () => {
    const brRes = compressApiPayload({
      body: largeJson,
      contentType: 'application/json',
      acceptEncoding: 'gzip, br',
    });
    expect(brRes.compressed).toBe(true);
    expect(brRes.encoding).toBe('br');
    expect(brRes.headers['Content-Encoding']).toBe('br');
    expect(brRes.headers.Vary).toBe('Accept-Encoding');
    expect(brRes.body.byteLength).toBeLessThan(Buffer.byteLength(largeJson));

    const gzRes = compressApiPayload({
      body: largeJson,
      contentType: 'application/json',
      acceptEncoding: 'gzip',
    });
    expect(gzRes.compressed).toBe(true);
    expect(gzRes.encoding).toBe('gzip');
  });

  it('skips compression for small payloads and text/event-stream SSE', () => {
    const small = compressApiPayload({
      body: JSON.stringify({ ok: true }),
      contentType: 'application/json',
      acceptEncoding: 'br, gzip',
    });
    expect(small.compressed).toBe(false);
    expect(small.headers.Vary).toBe('Accept-Encoding');

    const sse = compressApiPayload({
      body: `data: ${largeJson}\n\n`,
      contentType: 'text/event-stream; charset=utf-8',
      acceptEncoding: 'br, gzip',
    });
    expect(sse.compressed).toBe(false);
    expect(sse.headers['Content-Encoding']).toBeUndefined();
    expect(sse.headers.Vary).toBe('Accept-Encoding');
  });

  it('merges Accept-Encoding into existing Vary header without duplicates', () => {
    expect(mergeVaryAcceptEncoding('Origin')).toBe('Origin, Accept-Encoding');
    expect(mergeVaryAcceptEncoding('Origin, accept-encoding')).toBe(
      'Origin, accept-encoding',
    );
  });
});
