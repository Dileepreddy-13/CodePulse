import { describe, expect, it } from 'vitest';
import { scrubErrorLogDiagnostics } from './log-header-scrubber';

describe('scrubErrorLogDiagnostics (#8495)', () => {
  it('redacts password, authorization, cookie, and token keys recursively', () => {
    const scrubbed = scrubErrorLogDiagnostics({
      requestId: 'req-1',
      password: 'p1',
      headers: {
        Authorization: 'Bearer secret',
        Cookie: 'session=abc',
        'X-Trace': 'ok',
      },
      token: 'tok',
    });

    expect(scrubbed).toEqual({
      requestId: 'req-1',
      password: '[REDACTED]',
      headers: {
        Authorization: '[REDACTED]',
        Cookie: '[REDACTED]',
        'X-Trace': 'ok',
      },
      token: '[REDACTED]',
    });
  });
});
