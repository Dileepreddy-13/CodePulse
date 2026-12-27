import { BadRequestException, Injectable } from '@nestjs/common';

export interface SessionRevocationAuditEvent {
  eventType: 'GLOBAL_SIGN_OUT';
  userId: string;
  revokedCount: number;
  reason: string;
  timestamp: Date;
}

export interface SessionStoreAdapter {
  revokeAllForUser(userId: string, revokedAt: Date): Promise<number>;
}

export interface SecurityAuditSink {
  record(event: SessionRevocationAuditEvent): Promise<void> | void;
}

export interface GlobalSignOutResult {
  userId: string;
  revokedSessions: number;
  revokedAt: string;
  auditLogged: boolean;
}

@Injectable()
export class SessionRevocationService {
  private readonly revokedBeforeByUser = new Map<string, number>();
  private readonly auditEvents: SessionRevocationAuditEvent[] = [];

  constructor(
    private readonly sessionStore?: SessionStoreAdapter,
    private readonly auditSink?: SecurityAuditSink,
  ) {}

  /**
   * Invalidates all active refresh-token sessions for `userId`, records a
   * global revocation watermark timestamp, and writes a security audit event.
   */
  async revokeAllSessions(
    userId: string,
    reason = 'user_initiated_global_sign_out',
    now: Date = new Date(),
  ): Promise<GlobalSignOutResult> {
    if (!userId || !userId.trim()) {
      throw new BadRequestException('Authenticated userId is required for global sign-out');
    }

    const normalizedUserId = userId.trim();
    const revokedSessions = this.sessionStore
      ? await this.sessionStore.revokeAllForUser(normalizedUserId, now)
      : 0;

    this.revokedBeforeByUser.set(normalizedUserId, now.getTime());

    const auditEvent: SessionRevocationAuditEvent = {
      eventType: 'GLOBAL_SIGN_OUT',
      userId: normalizedUserId,
      revokedCount: revokedSessions,
      reason,
      timestamp: now,
    };

    if (this.auditSink) {
      await this.auditSink.record(auditEvent);
    } else {
      this.auditEvents.push(auditEvent);
    }

    return {
      userId: normalizedUserId,
      revokedSessions,
      revokedAt: now.toISOString(),
      auditLogged: true,
    };
  }

  /**
   * Returns `true` if a token issued at `issuedAtMs` predates (or matches) the
   * user's most recent global sign-out timestamp.
   */
  isTokenRevoked(userId: string, issuedAtMs: number): boolean {
    const watermark = this.revokedBeforeByUser.get(userId.trim());
    if (watermark === undefined) return false;
    return issuedAtMs <= watermark;
  }

  getRecordedAuditEvents(): SessionRevocationAuditEvent[] {
    return [...this.auditEvents];
  }
}
