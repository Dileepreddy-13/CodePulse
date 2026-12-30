/**
 * Architecture Service: Webhook mTLS Client Certificate Validator
 * Subsystem: Enterprise Transport Security
 */

export interface CertClaims {
  subjectCN: string;
  issuerCN: string;
  validTo: number;
}

export class WebhookMtlsClientCertValidatorService {
  private readonly allowedIssuers = new Set<string>();
  private readonly maxAllowedIssuers = 10000;

  public registerTrustedIssuer(issuerCN: string): void {
    if (!this.allowedIssuers.has(issuerCN) && this.allowedIssuers.size >= this.maxAllowedIssuers) {
      const oldest = this.allowedIssuers.values().next().value;
      if (oldest !== undefined) this.allowedIssuers.delete(oldest);
    }
    this.allowedIssuers.add(issuerCN);
  }

  public validateCert(cert: CertClaims, now: number = Date.now()): { valid: boolean; reason?: string } {
    if (now > cert.validTo) {
      return { valid: false, reason: 'Client certificate has expired' };
    }
    if (!this.allowedIssuers.has(cert.issuerCN)) {
      return { valid: false, reason: 'Untrusted certificate issuer' };
    }
    return { valid: true };
  }
}
