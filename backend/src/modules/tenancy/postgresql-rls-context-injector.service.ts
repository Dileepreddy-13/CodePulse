import { BadRequestException } from '@nestjs/common';
import { TenantContext } from '../../types/tenancy';

export class PostgresRlsContextInjector {
  createSessionQuery(ctx: TenantContext): string {
    if (!ctx || !ctx.tenantId || typeof ctx.tenantId !== 'string') {
      throw new BadRequestException('Invalid tenantId in context');
    }
    const sanitizedTenantId = ctx.tenantId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (sanitizedTenantId.length === 0) {
      throw new BadRequestException('Invalid tenantId in context');
    }
    const sanitizedOrgId = (typeof ctx.organizationId === 'string' ? ctx.organizationId : '').replace(/[^a-zA-Z0-9_-]/g, '');
    return `SET LOCAL app.current_tenant_id = '${sanitizedTenantId}'; SET LOCAL app.current_org_id = '${sanitizedOrgId}';`;
  }

  wrapQueryWithRls(ctx: TenantContext, sql: string): string {
    if (typeof sql !== 'string' || sql.trim().length === 0) {
      throw new BadRequestException('SQL query must be a non-empty string');
    }
    const cleanedSql = sql.trim().replace(/;+\s*$/, '');
    if (cleanedSql.includes(';')) {
      throw new BadRequestException('Multi-statement SQL is not allowed in RLS wrapper');
    }
    const sessionSetup = this.createSessionQuery(ctx);
    return `BEGIN; ${sessionSetup} ${cleanedSql}; COMMIT;`;
  }

  verifyTenantAccess(queryTenantId: string, activeContext: TenantContext): boolean {
    return queryTenantId === activeContext.tenantId;
  }
}
