import { CidrAllowlistEnforcer } from './cidr-allowlist-enforcer.service';

describe('CidrAllowlistEnforcer', () => {
  let enforcer: CidrAllowlistEnforcer;

  beforeEach(() => {
    enforcer = new CidrAllowlistEnforcer();
  });

  it('rejects malformed IPs and out-of-range CIDR prefix lengths', () => {
    expect(enforcer.isIpInCidr('invalid', '0.0.0.0/0')).toBe(false);
    expect(enforcer.isIpInCidr('999.0.0.1', '0.0.0.0/0')).toBe(false);
    expect(enforcer.isIpInCidr('10.0.0.1', '10.0.0.0/33')).toBe(false);
    expect(enforcer.isIpInCidr('10.0.0.1', '10.0.0.0/-1')).toBe(false);
    expect(enforcer.evaluateRequest('not-an-ip', []).allowed).toBe(false);
  });

  it('matches valid IPs within CIDR ranges', () => {
    expect(enforcer.isIpInCidr('10.0.0.5', '10.0.0.0/24')).toBe(true);
    expect(enforcer.evaluateRequest('10.0.0.5', [{ cidr: '10.0.0.0/24' } as never]).allowed).toBe(true);
  });
});
