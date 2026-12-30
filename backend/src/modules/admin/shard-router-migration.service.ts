import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class ShardRouterMigrationService {
  private readonly logger = new Logger(ShardRouterMigrationService.name);
  private tenantToShard = new Map<string, string>(); // tenantId -> shardId
  private readonly maxTenants = 10000;

  public assignShard(tenantId: string, shardId: string): void {
    if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new Error('tenantId must be a non-empty string');
    }
    if (typeof shardId !== 'string' || shardId.trim().length === 0) {
      throw new Error('shardId must be a non-empty string');
    }
    if (!this.tenantToShard.has(tenantId) && this.tenantToShard.size >= this.maxTenants) {
      const oldest = this.tenantToShard.keys().next().value;
      if (oldest !== undefined) this.tenantToShard.delete(oldest);
    }
    this.tenantToShard.set(tenantId, shardId);
  }

  public getShard(tenantId: string): string {
    if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new Error('tenantId must be a non-empty string');
    }
    return this.tenantToShard.get(tenantId) || 'shard-default';
  }

  public migrateTenantShard(tenantId: string, targetShard: string): { success: boolean; fromShard: string; toShard: string } {
    if (typeof targetShard !== 'string' || targetShard.trim().length === 0) {
      throw new Error('targetShard must be a non-empty string');
    }
    const from = this.getShard(tenantId);
    if (from === targetShard) {
      return { success: false, fromShard: from, toShard: targetShard };
    }
    this.tenantToShard.set(tenantId, targetShard);
    this.logger.log(`Migrated tenant ${tenantId} from ${from} to ${targetShard}`);
    return { success: true, fromShard: from, toShard: targetShard };
  }
}
