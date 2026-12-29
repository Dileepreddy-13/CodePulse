/**
 * SSRF IP-Range Blocker for Outbound HTTP Fetchers (Issue #8521)
 */

export function isBlockedIpAddress(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');

  // IPv6 loopback / link-local / unique-local
  if (ip === '::1' || ip === '0:0:0:0:0:0:0:1' || ip === '::') return true;
  if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) return true;

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  const v4 = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  const parts = v4.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p))) {
    return false;
  }

  const [a, b] = parts.map(Number);
  if (parts.some((p) => Number(p) > 255)) return true;

  if (a === 127) return true; // Loopback 127.0.0.0/8
  if (a === 10) return true; // RFC 1918 10.0.0.0/8
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC 1918 172.16.0.0/12
  if (a === 192 && b === 168) return true; // RFC 1918 192.168.0.0/16
  if (a === 169 && b === 254) return true; // Link-local & AWS IMDS 169.254.0.0/16
  if (a === 0) return true; // 0.0.0.0/8

  return false;
}

export function validateOutboundTargetHost(urlString: string, resolvedIps: string[] = []): {
  allowed: boolean;
  reason?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    return { allowed: false, reason: 'Invalid URL' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { allowed: false, reason: `Blocked protocol: ${parsed.protocol}` };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || isBlockedIpAddress(host)) {
    return { allowed: false, reason: `Blocked internal host: ${host}` };
  }

  for (const ip of resolvedIps) {
    if (isBlockedIpAddress(ip)) {
      return { allowed: false, reason: `Resolved IP is blocked: ${ip}` };
    }
  }

  return { allowed: true };
}
