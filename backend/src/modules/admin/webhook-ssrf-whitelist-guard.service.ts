import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class WebhookSsrfWhitelistGuardService {
  private readonly logger = new Logger(WebhookSsrfWhitelistGuardService.name);

  private isPrivateIpv4(ip: string): boolean {
    const parts = ip.split('.');
    if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) {
      return false;
    }
    const [a, b] = parts.map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }

  public validateWebhookDestination(targetUrl: string, headers: Record<string, string> = {}): { allowed: boolean; sanitizedHeaders: Record<string, string>; error?: string } {
    let parsed: URL;
    try {
      parsed = new URL(targetUrl);
    } catch {
      return { allowed: false, sanitizedHeaders: {}, error: 'INVALID_URL' };
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { allowed: false, sanitizedHeaders: {}, error: 'INVALID_PROTOCOL' };
    }

    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    const mappedIpv4 = host.startsWith('::ffff:') ? host.slice('::ffff:'.length) : null;
    const isPrivate =
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '::1' ||
      host === '::' ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      this.isPrivateIpv4(host) ||
      (mappedIpv4 !== null && this.isPrivateIpv4(mappedIpv4));

    if (isPrivate) {
      this.logger.error(`Blocked SSRF attempt to private address: ${host}`);
      return { allowed: false, sanitizedHeaders: {}, error: 'SSRF_PRIVATE_HOST_BLOCKED' };
    }

    // Whitelist headers (block Host, Authorization, Cookie overrides)
    const sanitized: Record<string, string> = {};
    const blockedHeaders = new Set(['host', 'authorization', 'cookie']);

    if (headers && typeof headers === 'object') {
      for (const [k, v] of Object.entries(headers)) {
        if (!blockedHeaders.has(k.toLowerCase())) {
          sanitized[k] = v;
        }
      }
    }

    return { allowed: true, sanitizedHeaders: sanitized };
  }
}
