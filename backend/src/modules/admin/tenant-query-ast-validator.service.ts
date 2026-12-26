import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class TenantQueryAstValidatorService {
  private readonly logger = new Logger(TenantQueryAstValidatorService.name);

  public validateQuery(querySql: string): { isCompliant: boolean; error?: string } {
    if (typeof querySql !== 'string' || querySql.trim().length === 0) {
      return { isCompliant: false, error: 'EMPTY_QUERY' };
    }

    // Strip block comments, line comments, and single/double-quoted string literals
    const stripped = querySql
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/--[^\r\n]*/g, ' ')
      .replace(/'(?:''|[^'])*'/g, "''")
      .replace(/"(?:""|[^"])*"/g, '""');

    // Reject stacked multi-statement queries (ignoring a single trailing semicolon)
    const withoutTrailingSemi = stripped.trim().replace(/;+\s*$/, '');
    if (withoutTrailingSemi.includes(';')) {
      this.logger.error(`Multi-statement query rejected: ${querySql.substring(0, 100)}`);
      return { isCompliant: false, error: 'MULTI_STATEMENT_NOT_ALLOWED' };
    }

    const normalized = withoutTrailingSemi.toLowerCase();
    const hasWhereTenantPredicate = /\bwhere\b[\s\S]*\b(tenant_id|tenantid)\b\s*(=|in\b)/.test(normalized);

    if (!hasWhereTenantPredicate) {
      this.logger.error(`Cross-tenant query rejected: missing tenant predicate. Query: ${querySql.substring(0, 100)}`);
      return { isCompliant: false, error: 'MISSING_TENANT_PREDICATE' };
    }

    return { isCompliant: true };
  }
}
