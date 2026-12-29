import { CustomDomainTlsProvisioner } from './custom-domain-tls-provisioner.service';

describe('CustomDomainTlsProvisioner', () => {
  let provisioner: CustomDomainTlsProvisioner;

  beforeEach(() => {
    provisioner = new CustomDomainTlsProvisioner();
  });

  it('handles nullish CNAME targets safely and rejects invalid domains or tenantIds', () => {
    expect(provisioner.verifyCname(null as unknown as string)).toBe(false);
    expect(() => provisioner.provisionTlsCertificate('bad_domain', 't1', 'ingress.codepulse.io')).toThrow();
    expect(() => provisioner.provisionTlsCertificate('app.example.com', '', 'ingress.codepulse.io')).toThrow();
  });

  it('provisions TLS certificate for valid domain and canonical CNAME', () => {
    const res = provisioner.provisionTlsCertificate('app.example.com', 't1', 'ingress.codepulse.io.');
    expect(res.tlsCertificateIssued).toBe(true);
    expect(res.status).toBe('active');
  });
});
