/**
 * Architecture Service: Tenant Role Delegation Manager
 * Subsystem: Enterprise Authentication & Cryptography [SEC-AUTH-46]
 */

import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export interface RoleDelegationLease {
  id: string;
  tenantId: string;
  granterUserId: string;
  granteeUserId: string;
  role: string;
  permissions: string[];
  expiresAt: number;
  revoked: boolean;
}

export class TenantRoleDelegationManagerService {
  private leases: Map<string, RoleDelegationLease>;

  constructor() {
    this.leases = new Map();
  }

  public createLease(
    tenantId: string,
    granterUserId: string,
    granteeUserId: string,
    role: string,
    permissions: string[],
    durationMs: number
  ): RoleDelegationLease {
    if (granterUserId === granteeUserId) {
      throw new BadRequestException('Self-delegation is prohibited');
    }
    const id = `lease_${Date.now()}_${randomUUID()}`;
    const lease: RoleDelegationLease = {
      id,
      tenantId,
      granterUserId,
      granteeUserId,
      role,
      permissions,
      expiresAt: Date.now() + durationMs,
      revoked: false
    };
    if (this.leases.size >= 10_000) {
      const oldestKey = this.leases.keys().next().value;
      if (oldestKey !== undefined) this.leases.delete(oldestKey);
    }
    this.leases.set(id, lease);
    return lease;
  }

  public evaluateDelegatedPermissions(tenantId: string, userId: string): string[] {
    const activePerms = new Set<string>();
    const now = Date.now();

    for (const lease of this.leases.values()) {
      if (
        lease.tenantId === tenantId &&
        lease.granteeUserId === userId &&
        !lease.revoked &&
        now < lease.expiresAt
      ) {
        lease.permissions.forEach(p => activePerms.add(p));
      }
    }

    return Array.from(activePerms);
  }

  public revokeLease(leaseId: string): boolean {
    const lease = this.leases.get(leaseId);
    if (!lease) return false;
    lease.revoked = true;
    return true;
  }
}
