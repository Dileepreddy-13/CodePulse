import { PostgresRlsContextInjector } from './postgresql-rls-context-injector.service';

describe('PostgresRlsContextInjector', () => {
  let injector: PostgresRlsContextInjector;

  beforeEach(() => {
    injector = new PostgresRlsContextInjector();
  });

  it('rejects tenantIds that sanitize to empty and blocks multi-statement SQL', () => {
    expect(() => injector.createSessionQuery({ tenantId: '!!!' } as never)).toThrow('Invalid tenantId');
    expect(() => injector.wrapQueryWithRls({ tenantId: 't1' } as never, '')).toThrow('non-empty string');
    expect(() =>
      injector.wrapQueryWithRls({ tenantId: 't1' } as never, 'SELECT 1; COMMIT; DROP TABLE users'),
    ).toThrow('Multi-statement SQL');
  });

  it('wraps single valid SQL statement in BEGIN/COMMIT RLS session', () => {
    const wrapped = injector.wrapQueryWithRls({ tenantId: 't1' } as never, 'SELECT * FROM users;');
    expect(wrapped).toContain("SET LOCAL app.current_tenant_id = 't1'");
    expect(wrapped).toContain('SELECT * FROM users; COMMIT;');
  });
});
