import { Injectable, Logger } from '@nestjs/common';

export interface ImpersonationSession {
  sessionId: string;
  adminId: string;
  targetUserId: string;
  revoked: boolean;
  expiresAt: number;
}

@Injectable()
export class AdminImpersonationGuardService {
  private readonly logger = new Logger(AdminImpersonationGuardService.name);
  private sessions = new Map<string, ImpersonationSession>();
  private readonly maxSessions = 10000;

  public startImpersonation(sessionId: string, adminId: string, targetUserId: string, ttlMs: number = 3600000): ImpersonationSession {
    if (typeof sessionId !== 'string' || sessionId.trim().length === 0) {
      throw new Error('sessionId must be a non-empty string');
    }
    if (typeof adminId !== 'string' || adminId.trim().length === 0) {
      throw new Error('adminId must be a non-empty string');
    }
    if (typeof targetUserId !== 'string' || targetUserId.trim().length === 0) {
      throw new Error('targetUserId must be a non-empty string');
    }
    if (adminId === targetUserId) {
      throw new Error('Admin cannot impersonate themselves');
    }
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      throw new Error('ttlMs must be a positive finite number');
    }

    const now = Date.now();
    const existing = this.sessions.get(sessionId);
    if (existing && !existing.revoked && existing.expiresAt > now) {
      throw new Error(`Impersonation session '${sessionId}' is already active`);
    }

    const session: ImpersonationSession = {
      sessionId,
      adminId,
      targetUserId,
      revoked: false,
      expiresAt: now + ttlMs
    };
    if (!this.sessions.has(sessionId) && this.sessions.size >= this.maxSessions) {
      const oldest = this.sessions.keys().next().value;
      if (oldest !== undefined) this.sessions.delete(oldest);
    }
    this.sessions.set(sessionId, session);
    this.logger.warn(`Admin ${adminId} initiated impersonation of user ${targetUserId} (Session: ${sessionId})`);
    return { ...session };
  }

  public revokeImpersonation(sessionId: string): boolean {
    const s = this.sessions.get(sessionId);
    if (!s) return false;
    s.revoked = true;
    this.logger.warn(`Impersonation session ${sessionId} revoked immediately.`);
    return true;
  }

  public validateSession(sessionId: string): boolean {
    if (typeof sessionId !== 'string' || sessionId.trim().length === 0) {
      return false;
    }
    const s = this.sessions.get(sessionId);
    if (!s) return false;
    if (s.revoked) return false;
    if (Date.now() >= s.expiresAt) {
      this.sessions.delete(sessionId);
      return false;
    }
    return true;
  }
}
