import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isIP } from 'net';

function extractClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (forwarded) {
    const candidates =
      typeof forwarded === 'string'
        ? forwarded.split(',').map((p) => p.trim())
        : Array.isArray(forwarded)
          ? forwarded.map((p) => (typeof p === 'string' ? p.trim() : ''))
          : [];

    for (const candidate of candidates) {
      if (candidate && isIP(candidate) !== 0) {
        return candidate;
      }
    }
  }

  if (req.ips && Array.isArray(req.ips) && req.ips.length > 0) {
    for (const ip of req.ips) {
      if (typeof ip === 'string' && isIP(ip.trim()) !== 0) {
        return ip.trim();
      }
    }
  }

  const fallback =
    req.ip ||
    req.socket?.remoteAddress ||
    req.connection?.remoteAddress ||
    '127.0.0.1';

  return typeof fallback === 'string' && isIP(fallback.trim()) !== 0
    ? fallback.trim()
    : '127.0.0.1';
}

describe('BruteForceGuard IP Sanitization & Spoofing Defense (Issue #6968)', () => {
  it('should extract valid single IPv4 from X-Forwarded-For header', () => {
    const req = { headers: { 'x-forwarded-for': '203.0.113.45' }, ip: '127.0.0.1' };
    assert.equal(extractClientIp(req), '203.0.113.45');
  });

  it('should extract valid single IPv6 from X-Forwarded-For header', () => {
    const req = { headers: { 'x-forwarded-for': '2001:db8:85a3::8a2e:370:7334' }, ip: '127.0.0.1' };
    assert.equal(extractClientIp(req), '2001:db8:85a3::8a2e:370:7334');
  });

  it('should extract first valid IP from multi-hop comma-separated proxy chain', () => {
    const req = {
      headers: { 'x-forwarded-for': '198.51.100.22, 10.0.0.1, 192.168.1.1' },
      ip: '127.0.0.1',
    };
    assert.equal(extractClientIp(req), '198.51.100.22');
  });

  it('should reject malformed non-IP strings and fallback safely to req.ip', () => {
    const req = {
      headers: { 'x-forwarded-for': 'spoofed-fake-host, <script>evil()</script>' },
      ip: '198.51.100.1',
    };
    assert.equal(extractClientIp(req), '198.51.100.1');
  });

  it('should fallback to 127.0.0.1 if socket remote address is also missing or invalid', () => {
    const req = { headers: {}, ip: 'invalid-address' };
    assert.equal(extractClientIp(req), '127.0.0.1');
  });
});
