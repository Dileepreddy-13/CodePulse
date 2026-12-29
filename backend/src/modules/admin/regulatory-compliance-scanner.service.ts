import { Injectable, Logger } from '@nestjs/common';

export interface SecurityConfig {
  tlsVersion: string;
  encryptionAtRestEnabled: boolean;
  auditLoggingEnabled: boolean;
  sessionTimeoutMinutes: number;
}

@Injectable()
export class RegulatoryComplianceScannerService {
  private readonly logger = new Logger(RegulatoryComplianceScannerService.name);

  public auditCompliance(config: SecurityConfig): { isHipaaCompliant: boolean; isPciCompliant: boolean; violations: string[] } {
    if (!config || typeof config !== 'object') {
      return {
        isHipaaCompliant: false,
        isPciCompliant: false,
        violations: ['INVALID_SECURITY_CONFIG'],
      };
    }

    const violations: string[] = [];

    if (config.tlsVersion !== '1.3' && config.tlsVersion !== '1.2') {
      violations.push('INSECURE_TLS_VERSION');
    }
    if (config.encryptionAtRestEnabled !== true) {
      violations.push('ENCRYPTION_AT_REST_DISABLED');
    }
    if (config.auditLoggingEnabled !== true) {
      violations.push('AUDIT_LOGGING_DISABLED');
    }
    if (
      !Number.isFinite(config.sessionTimeoutMinutes) ||
      config.sessionTimeoutMinutes <= 0 ||
      config.sessionTimeoutMinutes > 15
    ) {
      violations.push('EXCESSIVE_SESSION_TIMEOUT');
    }

    const compliant = violations.length === 0;
    return {
      isHipaaCompliant: compliant,
      isPciCompliant: compliant,
      violations
    };
  }
}
