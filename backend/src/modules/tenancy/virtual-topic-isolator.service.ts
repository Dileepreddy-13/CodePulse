import crypto from 'crypto';

export interface TenantContext {
  tenantId: string;
  secretKey: string;
}

export class VirtualTopicIsolatorService {
  private secretKey: string;

  constructor(secretKey: string = 'global-tenancy-master-secret-xyz999') {
    this.secretKey = secretKey;
  }

  public generateTenantToken(tenantId: string): string {
    const hmac = crypto.createHmac('sha256', this.secretKey);
    hmac.update(`tenant:${tenantId}`);
    return hmac.digest('hex');
  }

  public resolvePhysicalTopic(virtualTopic: string, tenantId: string, token: string): {
    authorized: boolean;
    physicalTopicName: string | null;
  } {
    if (
      typeof virtualTopic !== 'string' ||
      typeof tenantId !== 'string' ||
      typeof token !== 'string' ||
      token.length === 0
    ) {
      return { authorized: false, physicalTopicName: null };
    }

    const sanitizedTenant = tenantId.replace(/[^a-zA-Z0-9_-]/g, '');
    const sanitizedVirtual = virtualTopic.replace(/[^a-zA-Z0-9_.-]/g, '').replace(/^\.+|\.+$/g, '');
    if (sanitizedTenant.length === 0 || sanitizedVirtual.length === 0 || sanitizedVirtual.includes('..')) {
      return { authorized: false, physicalTopicName: null };
    }

    const expectedToken = this.generateTenantToken(tenantId);
    const expectedBuf = Buffer.from(expectedToken, 'utf8');
    const providedBuf = Buffer.from(token, 'utf8');
    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      return { authorized: false, physicalTopicName: null };
    }

    return {
      authorized: true,
      physicalTopicName: `cp.${sanitizedTenant}.${sanitizedVirtual}`
    };
  }
}
