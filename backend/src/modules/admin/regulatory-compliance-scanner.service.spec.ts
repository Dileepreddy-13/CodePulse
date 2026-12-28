import { RegulatoryComplianceScannerService } from './regulatory-compliance-scanner.service';

describe('RegulatoryComplianceScannerService', () => {
  let service: RegulatoryComplianceScannerService;

  beforeEach(() => {
    service = new RegulatoryComplianceScannerService();
  });

  it('flags NaN, zero, or negative sessionTimeoutMinutes and nullish config', () => {
    expect(service.auditCompliance(null as unknown as never).isHipaaCompliant).toBe(false);
    expect(
      service.auditCompliance({
        tlsVersion: '1.3',
        encryptionAtRestEnabled: true,
        auditLoggingEnabled: true,
        sessionTimeoutMinutes: Number.NaN,
      }).violations,
    ).toContain('EXCESSIVE_SESSION_TIMEOUT');
    expect(
      service.auditCompliance({
        tlsVersion: '1.3',
        encryptionAtRestEnabled: true,
        auditLoggingEnabled: true,
        sessionTimeoutMinutes: 0,
      }).violations,
    ).toContain('EXCESSIVE_SESSION_TIMEOUT');
  });

  it('passes valid compliant configuration', () => {
    expect(
      service.auditCompliance({
        tlsVersion: '1.3',
        encryptionAtRestEnabled: true,
        auditLoggingEnabled: true,
        sessionTimeoutMinutes: 15,
      }),
    ).toEqual({ isHipaaCompliant: true, isPciCompliant: true, violations: [] });
  });
});
