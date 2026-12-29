/**
 * Soft-Delete & 30-Day Recovery Manager for Organizations & Guilds (Issue #8556)
 *
 * Sets `deletedAt` and `purgeAfter` timestamps instead of hard-deleting immediately,
 * hides soft-deleted entities from standard list queries, supports admin restore
 * within the 30-day recovery window, and purges permanently expired records.
 */

export const RECOVERY_WINDOW_DAYS = 30;
export const RECOVERY_WINDOW_MS = RECOVERY_WINDOW_DAYS * 24 * 60 * 60 * 1000;

export type ManagedEntityType = 'organization' | 'guild';

export interface SoftDeletableEntity {
  id: string;
  entityType: ManagedEntityType;
  name: string;
  slug: string;
  ownerId: string;
  deletedAt: Date | null;
  deletedBy: string | null;
  purgeAfter: Date | null;
  deleteReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SoftDeleteAuditEntry {
  action: 'SOFT_DELETE' | 'RESTORE' | 'HARD_PURGE';
  entityType: ManagedEntityType;
  entityId: string;
  actorId: string;
  reason?: string;
  timestamp: Date;
}

export interface ListEntitiesOptions {
  entityType?: ManagedEntityType;
  includeDeleted?: boolean;
  onlyDeleted?: boolean;
  ownerId?: string;
}

export class EntityNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EntityNotFoundError';
  }
}

export class EntityRecoveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EntityRecoveryError';
  }
}

export class EntityPermissionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EntityPermissionError';
  }
}

export class SoftDeleteLifecycleManager {
  private readonly entities = new Map<string, SoftDeletableEntity>();
  private readonly auditLog: SoftDeleteAuditEntry[] = [];
  private readonly recoveryWindowMs: number;

  constructor(options?: { recoveryWindowDays?: number }) {
    const days = options?.recoveryWindowDays ?? RECOVERY_WINDOW_DAYS;
    if (!Number.isFinite(days) || days <= 0) {
      throw new Error('recoveryWindowDays must be a positive number');
    }
    this.recoveryWindowMs = days * 24 * 60 * 60 * 1000;
  }

  private key(entityType: ManagedEntityType, id: string): string {
    return `${entityType}::${id}`;
  }

  register(input: {
    id: string;
    entityType: ManagedEntityType;
    name: string;
    slug: string;
    ownerId: string;
    now?: Date;
  }): SoftDeletableEntity {
    const now = input.now ?? new Date();
    const record: SoftDeletableEntity = {
      id: input.id,
      entityType: input.entityType,
      name: input.name,
      slug: input.slug,
      ownerId: input.ownerId,
      deletedAt: null,
      deletedBy: null,
      purgeAfter: null,
      deleteReason: null,
      createdAt: now,
      updatedAt: now,
    };
    this.entities.set(this.key(input.entityType, input.id), record);
    return { ...record };
  }

  /**
   * Soft-deletes an org or guild by stamping `deletedAt` and `purgeAfter` (+30d).
   */
  softDelete(params: {
    entityType: ManagedEntityType;
    entityId: string;
    actorId: string;
    isAdmin?: boolean;
    reason?: string;
    now?: Date;
  }): SoftDeletableEntity {
    const entity = this.entities.get(this.key(params.entityType, params.entityId));
    if (!entity) {
      throw new EntityNotFoundError(
        `${params.entityType} "${params.entityId}" not found`,
      );
    }

    if (!params.isAdmin && entity.ownerId !== params.actorId) {
      throw new EntityPermissionError(
        'Only an owner or admin can soft-delete this entity',
      );
    }

    if (entity.deletedAt !== null) {
      return { ...entity };
    }

    const now = params.now ?? new Date();
    entity.deletedAt = now;
    entity.deletedBy = params.actorId;
    entity.purgeAfter = new Date(now.getTime() + this.recoveryWindowMs);
    entity.deleteReason = params.reason?.trim() || 'requested_deletion';
    entity.updatedAt = now;

    this.auditLog.push({
      action: 'SOFT_DELETE',
      entityType: params.entityType,
      entityId: params.entityId,
      actorId: params.actorId,
      reason: entity.deleteReason,
      timestamp: now,
    });

    return { ...entity };
  }

  /**
   * Admin-only restore clearing `deletedAt` within the 30-day recovery window.
   */
  restore(params: {
    entityType: ManagedEntityType;
    entityId: string;
    actorId: string;
    isAdmin: boolean;
    now?: Date;
  }): SoftDeletableEntity {
    if (!params.isAdmin) {
      throw new EntityPermissionError('Admin privileges are required to restore deleted entities');
    }

    const entity = this.entities.get(this.key(params.entityType, params.entityId));
    if (!entity) {
      throw new EntityNotFoundError(
        `${params.entityType} "${params.entityId}" not found`,
      );
    }

    if (entity.deletedAt === null) {
      throw new EntityRecoveryError(
        `${params.entityType} "${params.entityId}" is not currently deleted`,
      );
    }

    const now = params.now ?? new Date();
    if (entity.purgeAfter && now.getTime() > entity.purgeAfter.getTime()) {
      throw new EntityRecoveryError(
        `Recovery window expired for ${params.entityType} "${params.entityId}"`,
      );
    }

    entity.deletedAt = null;
    entity.deletedBy = null;
    entity.purgeAfter = null;
    entity.deleteReason = null;
    entity.updatedAt = now;

    this.auditLog.push({
      action: 'RESTORE',
      entityType: params.entityType,
      entityId: params.entityId,
      actorId: params.actorId,
      timestamp: now,
    });

    return { ...entity };
  }

  /**
   * Standard list query hides soft-deleted entities unless `includeDeleted` or `onlyDeleted` is set.
   */
  list(options: ListEntitiesOptions = {}): SoftDeletableEntity[] {
    const out: SoftDeletableEntity[] = [];
    for (const entity of this.entities.values()) {
      if (options.entityType && entity.entityType !== options.entityType) continue;
      if (options.ownerId && entity.ownerId !== options.ownerId) continue;

      const isDeleted = entity.deletedAt !== null;
      if (options.onlyDeleted && !isDeleted) continue;
      if (!options.includeDeleted && !options.onlyDeleted && isDeleted) continue;

      out.push({ ...entity });
    }
    return out.sort((a, b) => a.id.localeCompare(b.id));
  }

  getActiveById(
    entityType: ManagedEntityType,
    entityId: string,
  ): SoftDeletableEntity | null {
    const entity = this.entities.get(this.key(entityType, entityId));
    if (!entity || entity.deletedAt !== null) return null;
    return { ...entity };
  }

  /**
   * Permanently removes entities whose 30-day recovery window has elapsed.
   */
  purgeExpired(actorId: string, now: Date = new Date()): number {
    let purged = 0;
    for (const [k, entity] of this.entities.entries()) {
      if (
        entity.deletedAt !== null &&
        entity.purgeAfter !== null &&
        now.getTime() >= entity.purgeAfter.getTime()
      ) {
        this.entities.delete(k);
        purged += 1;
        this.auditLog.push({
          action: 'HARD_PURGE',
          entityType: entity.entityType,
          entityId: entity.id,
          actorId,
          timestamp: now,
        });
      }
    }
    return purged;
  }

  getAuditLog(): SoftDeleteAuditEntry[] {
    return this.auditLog.map((e) => ({ ...e }));
  }
}
