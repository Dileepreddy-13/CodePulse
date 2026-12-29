import { describe, expect, it } from 'vitest';
import { DualKeyRotationManager } from './vault-dual-key';

describe('DualKeyRotationManager (#8526)', () => {
  it('accepts old and new keys during grace period and rejects retired key after expiry', () => {
    const mgr = new DualKeyRotationManager('key-version-1-secret-1234');
    const oldSig = mgr.sign('token-payload');

    mgr.rotate('key-version-2-secret-5678', 5_000, 1_000);
    const newSig = mgr.sign('token-payload');

    expect(mgr.verify('token-payload', newSig, 2_000)).toBe(true);
    expect(mgr.verify('token-payload', oldSig, 4_000)).toBe(true); // within grace
    expect(mgr.verify('token-payload', oldSig, 6_001)).toBe(false); // expired
    expect(mgr.verify('token-payload', newSig, 6_001)).toBe(true);
  });
});
