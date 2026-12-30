import { CrlVerificationResult } from '../../types/security';

export class MtlsCrlVerifierService {
  private readonly revokedSerials = new Map<string, string>(); // serial -> reason
  private readonly maxRevokedSerials = 10000;

  constructor(private readonly crlIssuer: string = 'CodePulse-Intermediate-CA') {}

  public loadRevokedSerial(serialNumber: string, reason: string = 'KeyCompromise'): void {
    const key = serialNumber.toUpperCase();
    if (!this.revokedSerials.has(key) && this.revokedSerials.size >= this.maxRevokedSerials) {
      const oldest = this.revokedSerials.keys().next().value;
      if (oldest !== undefined) this.revokedSerials.delete(oldest);
    }
    this.revokedSerials.set(key, reason);
  }

  public verifyCertificate(serialNumber: string): CrlVerificationResult {
    const formatted = serialNumber.toUpperCase();
    const isRevoked = this.revokedSerials.has(formatted);

    return {
      isRevoked,
      serialNumber: formatted,
      revocationReason: isRevoked ? this.revokedSerials.get(formatted) : undefined,
      crlIssuer: this.crlIssuer
    };
  }
}
