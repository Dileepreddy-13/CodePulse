import { DomainCertificateStatus } from '../../types/tenancy';

export class CustomDomainTlsProvisioner {
  private canonicalTarget: string;

  constructor(canonicalTarget: string = 'ingress.codepulse.io') {
    this.canonicalTarget = canonicalTarget;
  }

  verifyCname(cnameTarget: string): boolean {
    if (typeof cnameTarget !== 'string') {
      return false;
    }
    return cnameTarget.trim().toLowerCase().replace(/\.$/, '') === this.canonicalTarget.toLowerCase();
  }

  provisionTlsCertificate(domain: string, tenantId: string, resolvedCname: string): DomainCertificateStatus {
    const normalizedDomain = typeof domain === 'string' ? domain.trim().toLowerCase().replace(/\.$/, '') : '';
    const isValidDomain = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(
      normalizedDomain,
    );
    if (!isValidDomain || typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new Error('Valid domain and non-empty tenantId are required');
    }

    const verified = this.verifyCname(resolvedCname);
    if (!verified) {
      return {
        domain: normalizedDomain,
        tenantId,
        cnameVerified: false,
        tlsCertificateIssued: false,
        status: 'pending_cname'
      };
    }

    const expires = new Date();
    expires.setDate(expires.getDate() + 90);

    return {
      domain: normalizedDomain,
      tenantId,
      cnameVerified: true,
      tlsCertificateIssued: true,
      expiresAt: expires.toISOString(),
      status: 'active'
    };
  }
}
