import { describe, expect, it } from 'vitest';
import { isBlockedIpAddress, validateOutboundTargetHost } from './ssrf-guard';

describe('SSRF IP-Range Blocker (#8521)', () => {
  it('blocks RFC 1918, loopback, link-local IMDS, and IPv6 loopback addresses', () => {
    expect(isBlockedIpAddress('127.0.0.1')).toBe(true);
    expect(isBlockedIpAddress('10.0.0.5')).toBe(true);
    expect(isBlockedIpAddress('172.16.0.1')).toBe(true);
    expect(isBlockedIpAddress('192.168.1.10')).toBe(true);
    expect(isBlockedIpAddress('169.254.169.254')).toBe(true);
    expect(isBlockedIpAddress('::1')).toBe(true);
    expect(isBlockedIpAddress('::ffff:127.0.0.1')).toBe(true);
    expect(isBlockedIpAddress('93.184.216.34')).toBe(false);
  });

  it('validates outbound URLs and resolved DNS IPs', () => {
    expect(validateOutboundTargetHost('https://api.github.com', ['140.82.121.6']).allowed).toBe(true);
    expect(validateOutboundTargetHost('http://169.254.169.254/latest/meta-data').allowed).toBe(false);
    expect(validateOutboundTargetHost('https://evil.example', ['10.1.2.3']).allowed).toBe(false);
    expect(validateOutboundTargetHost('file:///etc/passwd').allowed).toBe(false);
  });
});
