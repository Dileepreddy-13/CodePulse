import { BadRequestException } from '@nestjs/common';

export interface LockLease {
  resource: string;
  ownerId: string;
  fencingToken: number;
  expiresAtMs: number;
}

export interface FencingLockStore {
  acquire(
    resource: string,
    ownerId: string,
    ttlMs: number,
    nowMs: number,
  ): Promise<LockLease | null>;
  renew(
    resource: string,
    ownerId: string,
    fencingToken: number,
    ttlMs: number,
    nowMs: number,
  ): Promise<LockLease | null>;
  release(
    resource: string,
    ownerId: string,
    fencingToken: number,
  ): Promise<boolean>;
}

export class InMemoryFencingLockStore implements FencingLockStore {
  private readonly leases = new Map<string, LockLease>();
  private readonly counters = new Map<string, number>();
  private readonly maxLeases = 10000;

  async acquire(
    resource: string,
    ownerId: string,
    ttlMs: number,
    nowMs: number,
  ): Promise<LockLease | null> {
    if (!resource?.trim() || !ownerId?.trim()) {
      throw new BadRequestException('resource and ownerId are required');
    }
    if (ttlMs <= 0) {
      throw new BadRequestException('ttlMs must be positive');
    }

    const existing = this.leases.get(resource);
    if (existing && existing.expiresAtMs > nowMs && existing.ownerId !== ownerId) {
      return null;
    }

    const nextToken = (this.counters.get(resource) ?? 0) + 1;
    this.counters.set(resource, nextToken);

    const lease: LockLease = {
      resource,
      ownerId,
      fencingToken: nextToken,
      expiresAtMs: nowMs + ttlMs,
    };
    if (!this.leases.has(resource) && this.leases.size >= this.maxLeases) {
      const oldest = this.leases.keys().next().value;
      if (oldest !== undefined) this.leases.delete(oldest);
    }
    this.leases.set(resource, lease);
    return { ...lease };
  }

  async renew(
    resource: string,
    ownerId: string,
    fencingToken: number,
    ttlMs: number,
    nowMs: number,
  ): Promise<LockLease | null> {
    const existing = this.leases.get(resource);
    if (
      !existing ||
      existing.ownerId !== ownerId ||
      existing.fencingToken !== fencingToken ||
      existing.expiresAtMs <= nowMs
    ) {
      return null;
    }

    const updated: LockLease = {
      ...existing,
      expiresAtMs: nowMs + ttlMs,
    };
    this.leases.set(resource, updated);
    return { ...updated };
  }

  async release(
    resource: string,
    ownerId: string,
    fencingToken: number,
  ): Promise<boolean> {
    const existing = this.leases.get(resource);
    if (
      !existing ||
      existing.ownerId !== ownerId ||
      existing.fencingToken !== fencingToken
    ) {
      return false;
    }
    this.leases.delete(resource);
    return true;
  }
}

export class StaleFencingTokenError extends Error {
  constructor(resource: string, receivedToken: number, highestSeen: number) {
    super(
      `Stale fencing token for ${resource}: received ${receivedToken}, highest seen ${highestSeen}`,
    );
    this.name = 'StaleFencingTokenError';
  }
}

export class FencingTokenGuard {
  private readonly highestTokenByResource = new Map<string, number>();

  validate(resource: string, fencingToken: number): void {
    const highest = this.highestTokenByResource.get(resource) ?? 0;
    if (fencingToken < highest) {
      throw new StaleFencingTokenError(resource, fencingToken, highest);
    }
    if (fencingToken > highest) {
      this.highestTokenByResource.set(resource, fencingToken);
    }
  }
}
