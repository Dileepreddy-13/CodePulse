/**
 * Strict Tenant Context Extraction & Scoping Guard (Issue #8522)
 */

export class TenantScopeError extends Error {
  public readonly statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'TenantScopeError';
  }
}

export function resolveScopedTenantId(
  authenticatedTenantId: string | null | undefined,
  requestedTenantId?: string | null,
): string {
  const authTenant = authenticatedTenantId?.trim();
  if (!authTenant) {
    throw new TenantScopeError('Missing authenticated tenant context');
  }

  const reqTenant = requestedTenantId?.trim();
  if (reqTenant && reqTenant !== authTenant) {
    throw new TenantScopeError(
      `Spoofed tenant ID "${reqTenant}" does not match authenticated tenant "${authTenant}"`,
    );
  }

  return authTenant;
}

export function resolveTenantShardKey(tenantId: string, shardCount = 16): number {
  const safeCount = Math.max(1, Math.floor(shardCount));
  let hash = 2166136261;
  for (let i = 0; i < tenantId.length; i++) {
    hash ^= tenantId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % safeCount;
}
