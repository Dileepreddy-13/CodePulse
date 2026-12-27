/**
 * Immutable Admin Action Audit Log Writer (Issue #8527)
 */

const SECRET_KEY_RE = /(?:secret|token|password|passwd|apikey|api_key|authorization|cookie|private_key)/i;
export const AUDIT_REDACTED = '[REDACTED]';

export type AdminAuditAction =
  | 'DISPUTE_RESOLVED'
  | 'ROLE_CHANGED'
  | 'USER_BANNED'
  | 'CONFIG_UPDATED';

export interface AdminAuditEntryInput {
  actorId: string;
  action: AdminAuditAction;
  targetResource: string;
  diffSummary: Record<string, unknown>;
  timestamp?: Date;
}

export interface ImmutableAdminAuditEntry {
  readonly actorId: string;
  readonly action: AdminAuditAction;
  readonly targetResource: string;
  readonly diffSummary: Readonly<Record<string, unknown>>;
  readonly timestamp: string;
}

function sanitizeDiff(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeDiff(item, seen));
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SECRET_KEY_RE.test(k) ? AUDIT_REDACTED : sanitizeDiff(v, seen);
  }
  return out;
}

export class AdminAuditLogWriter {
  private readonly entries: ImmutableAdminAuditEntry[] = [];

  record(input: AdminAuditEntryInput): ImmutableAdminAuditEntry {
    if (!input.actorId?.trim()) {
      throw new Error('actorId is required for admin audit log');
    }
    const sanitized = sanitizeDiff(input.diffSummary) as Record<string, unknown>;
    const entry: ImmutableAdminAuditEntry = Object.freeze({
      actorId: input.actorId.trim(),
      action: input.action,
      targetResource: input.targetResource.trim(),
      diffSummary: Object.freeze(sanitized),
      timestamp: (input.timestamp ?? new Date()).toISOString(),
    });
    this.entries.push(entry);
    return entry;
  }

  getEntries(): ReadonlyArray<ImmutableAdminAuditEntry> {
    return Object.freeze([...this.entries]);
  }
}
