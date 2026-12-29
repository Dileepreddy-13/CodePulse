import { ShardRouterMigrationService } from './shard-router-migration.service';

describe('ShardRouterMigrationService', () => {
  let service: ShardRouterMigrationService;

  beforeEach(() => {
    service = new ShardRouterMigrationService();
  });

  it('rejects blank tenantId or shardId and prevents no-op same-shard migration', () => {
    expect(() => service.assignShard('', 'shard-1')).toThrow();
    expect(() => service.assignShard('t1', '')).toThrow();
    expect(() => service.migrateTenantShard('t1', '')).toThrow();

    service.assignShard('t1', 'shard-1');
    expect(service.migrateTenantShard('t1', 'shard-1')).toEqual({
      success: false,
      fromShard: 'shard-1',
      toShard: 'shard-1',
    });
    expect(service.migrateTenantShard('t1', 'shard-2')).toEqual({
      success: true,
      fromShard: 'shard-1',
      toShard: 'shard-2',
    });
  });
});
