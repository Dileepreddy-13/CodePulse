import { WebhookSsrfWhitelistGuardService } from './webhook-ssrf-whitelist-guard.service';

describe('WebhookSsrfWhitelistGuardService', () => {
  let service: WebhookSsrfWhitelistGuardService;

  beforeEach(() => {
    service = new WebhookSsrfWhitelistGuardService();
  });

  it('blocks IPv6 loopback, IPv4-mapped IPv6, 172.16/12, 0.0.0.0, and .internal hosts', () => {
    expect(service.validateWebhookDestination('http://[::1]/hook', {}).allowed).toBe(false);
    expect(service.validateWebhookDestination('http://[::ffff:127.0.0.1]/hook', {}).allowed).toBe(false);
    expect(service.validateWebhookDestination('http://172.16.0.5/hook', {}).allowed).toBe(false);
    expect(service.validateWebhookDestination('http://0.0.0.0/hook', {}).allowed).toBe(false);
    expect(service.validateWebhookDestination('http://metadata.internal/hook', {}).allowed).toBe(false);
  });

  it('allows public HTTPS destinations and strips blocked headers', () => {
    const res = service.validateWebhookDestination('https://example.com/webhook', {
      Authorization: 'Bearer secret',
      'X-Custom': 'ok',
    });
    expect(res.allowed).toBe(true);
    expect(res.sanitizedHeaders).toEqual({ 'X-Custom': 'ok' });
  });
});
