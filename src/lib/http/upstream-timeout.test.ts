import { afterEach, describe, expect, it } from 'vitest';
import {
  fetchWithUpstreamTimeout,
  mapUpstreamErrorToHttpStatus,
  resolveUpstreamTimeoutMs,
  UpstreamTimeoutError,
} from './upstream-timeout';

const ORIG_ENV = process.env.UPSTREAM_API_TIMEOUT_MS;

afterEach(() => {
  if (ORIG_ENV === undefined) delete process.env.UPSTREAM_API_TIMEOUT_MS;
  else process.env.UPSTREAM_API_TIMEOUT_MS = ORIG_ENV;
});

describe('Upstream AbortController Timeout (#8541)', () => {
  it('reads timeout from env when no explicit override is passed', () => {
    process.env.UPSTREAM_API_TIMEOUT_MS = '3500';
    expect(resolveUpstreamTimeoutMs()).toBe(3500);
    expect(resolveUpstreamTimeoutMs(1200)).toBe(1200);
  });

  it('aborts slow upstream calls and maps timeout to HTTP 504', async () => {
    const slowFetch = (_url: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const e = new Error('aborted');
          e.name = 'AbortError';
          reject(e);
        });
        setTimeout(() => resolve(new Response('ok')), 500);
      });

    try {
      await fetchWithUpstreamTimeout(
        'https://api.github.com/users/octocat',
        { timeoutMs: 25 },
        slowFetch as typeof fetch,
      );
      throw new Error('Expected UpstreamTimeoutError');
    } catch (err) {
      expect(err).toBeInstanceOf(UpstreamTimeoutError);
      expect(mapUpstreamErrorToHttpStatus(err)).toBe(504);
    }
  });
});
