import { CrossTenantSchemaGuardService } from './cross-tenant-schema-guard.service';

describe('CrossTenantSchemaGuardService', () => {
  let service: CrossTenantSchemaGuardService;

  beforeEach(() => {
    service = new CrossTenantSchemaGuardService();
  });

  it('resets multi-schema search_path and empty schemas back to public', () => {
    const conn1 = { currentSchema: 'public, tenant_a' };
    expect(service.sanitizeConnectionOnRelease(conn1)).toEqual({ reset: true, currentSchema: 'public' });
    expect(conn1.currentSchema).toBe('public');

    const conn2 = { currentSchema: '' };
    expect(service.sanitizeConnectionOnRelease(conn2)).toEqual({ reset: true, currentSchema: 'public' });
  });

  it('normalizes casing/whitespace for public and rejects nullish connections', () => {
    const conn = { currentSchema: ' PUBLIC ' };
    expect(service.sanitizeConnectionOnRelease(conn)).toEqual({ reset: false, currentSchema: 'public' });
    expect(conn.currentSchema).toBe('public');
    expect(() => service.sanitizeConnectionOnRelease(null as unknown as { currentSchema: string })).toThrow();
  });
});
