import { TenantQueryAstValidatorService } from './tenant-query-ast-validator.service';

describe('TenantQueryAstValidatorService', () => {
  let service: TenantQueryAstValidatorService;

  beforeEach(() => {
    service = new TenantQueryAstValidatorService();
  });

  it('rejects tenant_id hidden inside comments, string literals, or stacked queries', () => {
    expect(service.validateQuery('SELECT * FROM users -- tenant_id = 1')).toEqual({
      isCompliant: false,
      error: 'MISSING_TENANT_PREDICATE',
    });
    expect(service.validateQuery("SELECT * FROM users WHERE name = 'tenant_id = 1'")).toEqual({
      isCompliant: false,
      error: 'MISSING_TENANT_PREDICATE',
    });
    expect(service.validateQuery('SELECT * FROM users WHERE tenant_id = $1; DROP TABLE users')).toEqual({
      isCompliant: false,
      error: 'MULTI_STATEMENT_NOT_ALLOWED',
    });
  });

  it('accepts valid parameterized tenant-scoped queries', () => {
    expect(service.validateQuery('SELECT id FROM users WHERE tenant_id = $1;')).toEqual({
      isCompliant: true,
    });
  });
});
