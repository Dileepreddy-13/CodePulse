import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';

export interface RolePermit {
  permitId: string;
  granteeId: string;
  role: string;
  expiresAt: number;
}

@Injectable()
export class EphemeralAdminDelegationService {
  private readonly logger = new Logger(EphemeralAdminDelegationService.name);
  private permits = new Map<string, RolePermit>();
  private readonly maxPermits = 10000;

  public grantEphemeralPermit(permitId: string, granteeId: string, role: string, ttlMs: number): RolePermit {
    if (typeof permitId !== 'string' || permitId.trim().length === 0) {
      throw new BadRequestException('permitId must be a non-empty string');
    }
    if (typeof granteeId !== 'string' || granteeId.trim().length === 0) {
      throw new BadRequestException('granteeId must be a non-empty string');
    }
    if (typeof role !== 'string' || role.trim().length === 0) {
      throw new BadRequestException('role must be a non-empty string');
    }
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      throw new BadRequestException('ttlMs must be a positive finite number');
    }

    const now = Date.now();
    const existing = this.permits.get(permitId);
    if (existing) {
      if (existing.expiresAt > now) {
        throw new ConflictException(`Permit '${permitId}' is already active`);
      }
      this.permits.delete(permitId);
    }

    const permit: RolePermit = {
      permitId,
      granteeId,
      role,
      expiresAt: now + ttlMs
    };
    if (!this.permits.has(permitId) && this.permits.size >= this.maxPermits) {
      const oldest = this.permits.keys().next().value;
      if (oldest !== undefined) this.permits.delete(oldest);
    }
    this.permits.set(permitId, permit);
    this.logger.log(`Granted ephemeral permit ${permitId} for role ${role} to ${granteeId} (TTL: ${ttlMs}ms)`);
    return { ...permit };
  }

  public validatePermit(permitId: string, now: number = Date.now()): boolean {
    if (typeof permitId !== 'string' || !Number.isFinite(now)) {
      return false;
    }
    const permit = this.permits.get(permitId);
    if (!permit) return false;
    if (permit.expiresAt <= now) {
      this.permits.delete(permitId);
      return false;
    }
    return true;
  }
}
