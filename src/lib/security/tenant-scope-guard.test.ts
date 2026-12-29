import { describe, expect, it } from 'vitest';
import {
  resolveScopedTenantId,
  resolveTenantShardKey,
  TenantScopeError,
} from './tenant-scope-guard';

describe('Tenant Scope Guard (#8522)', () => {
  it('returns authenticated tenant and rejects missing or spoofed tenant IDs', () => {
    expect(resolveScopedTenantId('org-1')).toBe('org-1');
    expect(resolveScopedTenantId('org-1', 'org-1')).toBe('org-1');
    expect(() => resolveScopedTenantId('')).toThrow(TenantScopeError);
    expect(() => resolveScopedTenantId('org-1', 'org-2')).toThrow(TenantScopeError);
  });

  it('maps tenant IDs deterministically to shard buckets', () => {
    const s1 = resolveTenantShardKey('org-1', 16);
    const s2 = resolveTenantShardKey('org-1', 16);
    expect(s1).toBe(s2);
    expect(s1).toBeGreaterThanOrEqual(0);
    expect(s1).toBeLessThan(16);
  });
});
