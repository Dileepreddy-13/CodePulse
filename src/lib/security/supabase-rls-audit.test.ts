import { describe, expect, it } from 'vitest';
import {
  auditRlsPolicyCoverage,
  canAccessUserRow,
  USER_TABLES_RLS_SPEC,
} from './supabase-rls-audit';

describe('Supabase RLS Policy Audit (#8514)', () => {
  it('ensures every user table defines SELECT, INSERT, UPDATE, and DELETE policies', () => {
    expect(auditRlsPolicyCoverage(USER_TABLES_RLS_SPEC)).toEqual({
      compliant: true,
      missing: [],
    });
  });

  it('prevents user A from reading or mutating user B records', () => {
    expect(canAccessUserRow('user-a', 'user-a')).toBe(true);
    expect(canAccessUserRow('user-a', 'user-b')).toBe(false);
    expect(canAccessUserRow(null, 'user-b')).toBe(false);
  });
});
