/**
 * Strict Bounty Lifecycle State Machine (Issue #8531)
 */

export type BountyStatus =
  | 'open'
  | 'claimed'
  | 'submitted'
  | 'verified'
  | 'paid'
  | 'disputed';

export const ALLOWED_BOUNTY_TRANSITIONS: Record<BountyStatus, ReadonlyArray<BountyStatus>> = {
  open: ['claimed'],
  claimed: ['submitted', 'open'],
  submitted: ['verified', 'disputed'],
  verified: ['paid', 'disputed'],
  paid: [],
  disputed: ['verified', 'open'],
};

export interface BountyTransitionAuditEvent {
  bountyId: string;
  from: BountyStatus;
  to: BountyStatus;
  actorId: string;
  timestamp: string;
}

export class IllegalBountyTransitionError extends Error {
  public readonly statusCode = 409;
  constructor(from: BountyStatus, to: BountyStatus) {
    super(`Illegal bounty status transition: "${from}" -> "${to}"`);
    this.name = 'IllegalBountyTransitionError';
  }
}

export class BountyStateMachine {
  private readonly auditEvents: BountyTransitionAuditEvent[] = [];

  canTransition(from: BountyStatus, to: BountyStatus): boolean {
    return ALLOWED_BOUNTY_TRANSITIONS[from].includes(to);
  }

  transition(
    bountyId: string,
    from: BountyStatus,
    to: BountyStatus,
    actorId: string,
    now: Date = new Date(),
  ): { status: BountyStatus; auditEvent: BountyTransitionAuditEvent } {
    if (!this.canTransition(from, to)) {
      throw new IllegalBountyTransitionError(from, to);
    }

    const auditEvent: BountyTransitionAuditEvent = {
      bountyId,
      from,
      to,
      actorId,
      timestamp: now.toISOString(),
    };
    this.auditEvents.push(auditEvent);

    return { status: to, auditEvent };
  }

  getAuditEvents(): BountyTransitionAuditEvent[] {
    return this.auditEvents.map((e) => ({ ...e }));
  }
}
