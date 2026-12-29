/**
 * Supabase RLS Policy Auditor & Tenant Isolation Verifier (Issue #8514)
 */

export type RlsOperation = 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE';

export interface TableRlsPolicySpec {
  table: string;
  rlsEnabled: boolean;
  policies: Record<RlsOperation, string | null>;
}

export const USER_TABLES_RLS_SPEC: ReadonlyArray<TableRlsPolicySpec> = [
  {
    table: 'user_bookmarks',
    rlsEnabled: true,
    policies: {
      SELECT: 'auth.uid() = user_id',
      INSERT: 'auth.uid() = user_id',
      UPDATE: 'auth.uid() = user_id',
      DELETE: 'auth.uid() = user_id',
    },
  },
  {
    table: 'user_notifications',
    rlsEnabled: true,
    policies: {
      SELECT: 'auth.uid() = user_id',
      INSERT: 'auth.uid() = user_id',
      UPDATE: 'auth.uid() = user_id',
      DELETE: 'auth.uid() = user_id',
    },
  },
  {
    table: 'user_private_settings',
    rlsEnabled: true,
    policies: {
      SELECT: 'auth.uid() = user_id',
      INSERT: 'auth.uid() = user_id',
      UPDATE: 'auth.uid() = user_id',
      DELETE: 'auth.uid() = user_id',
    },
  },
];

export function auditRlsPolicyCoverage(specs: ReadonlyArray<TableRlsPolicySpec>): {
  compliant: boolean;
  missing: string[];
} {
  const ops: RlsOperation[] = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'];
  const missing: string[] = [];

  for (const spec of specs) {
    if (!spec.rlsEnabled) {
      missing.push(`${spec.table}: RLS disabled`);
    }
    for (const op of ops) {
      if (!spec.policies[op]?.trim()) {
        missing.push(`${spec.table}: missing ${op} policy`);
      }
    }
  }

  return { compliant: missing.length === 0, missing };
}

export function canAccessUserRow(
  authUid: string | null | undefined,
  rowOwnerId: string,
): boolean {
  if (!authUid?.trim()) return false;
  return authUid.trim() === rowOwnerId.trim();
}
