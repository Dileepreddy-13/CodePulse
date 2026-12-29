import { CidrRule } from '../../types/tenancy';

export class CidrAllowlistEnforcer {
  private ipToInt(ip: string): number | null {
    if (typeof ip !== 'string') return null;
    const parts = ip.trim().split('.');
    if (parts.length !== 4) return null;
    let acc = 0;
    for (const part of parts) {
      if (!/^\d{1,3}$/.test(part)) return null;
      const octet = Number(part);
      if (octet < 0 || octet > 255) return null;
      acc = (acc << 8) + octet;
    }
    return acc >>> 0;
  }

  isIpInCidr(ip: string, cidr: string): boolean {
    if (typeof ip !== 'string' || typeof cidr !== 'string') return false;
    const slashParts = cidr.trim().split('/');
    if (slashParts.length > 2) return false;

    const [range, bitsStr] = slashParts;
    const bits = bitsStr !== undefined ? (/^\d{1,2}$/.test(bitsStr) ? Number(bitsStr) : Number.NaN) : 32;
    if (!Number.isInteger(bits) || bits < 0 || bits > 32) return false;

    const ipInt = this.ipToInt(ip);
    const rangeInt = this.ipToInt(range);
    if (ipInt === null || rangeInt === null) return false;

    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return (ipInt & mask) === (rangeInt & mask);
  }

  evaluateRequest(clientIp: string, allowlist: CidrRule[]): { allowed: boolean; reason?: string } {
    if (this.ipToInt(clientIp) === null) {
      return { allowed: false, reason: `Invalid client IP: ${clientIp}` };
    }
    if (!allowlist || allowlist.length === 0) {
      return { allowed: true }; // No restrictions if allowlist is empty
    }
    const matched = allowlist.some((rule) => rule && this.isIpInCidr(clientIp, rule.cidr));
    if (matched) {
      return { allowed: true };
    }
    return { allowed: false, reason: `Client IP ${clientIp} not in tenant allowlist` };
  }
}
