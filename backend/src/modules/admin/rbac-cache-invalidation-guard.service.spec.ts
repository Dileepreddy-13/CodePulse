import { RbacCacheInvalidationGuardService } from './rbac-cache-invalidation-guard.service';

describe('RbacCacheInvalidationGuardService', () => {
  let service: RbacCacheInvalidationGuardService;

  beforeEach(() => {
    service = new RbacCacheInvalidationGuardService();
  });

  it('invalidates transitive ancestor roles across multiple hops', () => {
    service.registerRelation('viewer', 'editor');
    service.registerRelation('editor', 'admin');
    service.registerRelation('admin', 'superadmin');

    service.setCache('viewer', { perms: ['read'] });
    service.setCache('editor', { perms: ['read', 'write'] });
    service.setCache('admin', { perms: ['all'] });
    service.setCache('superadmin', { perms: ['root'] });

    const evicted = service.invalidateRoleHierarchy('viewer');
    expect(evicted).toBe(4);
  });

  it('terminates cleanly on cyclic role hierarchies', () => {
    service.registerRelation('roleA', 'roleB');
    service.registerRelation('roleB', 'roleA');
    service.setCache('roleA', true);
    service.setCache('roleB', true);

    const evicted = service.invalidateRoleHierarchy('roleA');
    expect(evicted).toBe(2);
  });
});
