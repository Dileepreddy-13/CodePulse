import { CustomDomainCnameVerifierService } from './custom-domain-cname-verifier.service';

describe('CustomDomainCnameVerifierService', () => {
  let service: CustomDomainCnameVerifierService;

  beforeEach(() => {
    service = new CustomDomainCnameVerifierService();
  });

  it('normalizes trailing FQDN dots and whitespace', () => {
    expect(service.verifyCname(' code.example.com. ', ' CNAME.CODEPULSE.IO. ')).toEqual({
      verified: true,
      domain: 'code.example.com',
      sslReady: true,
    });
  });

  it('safely rejects invalid domains and non-string resolvedTarget without throwing', () => {
    expect(service.verifyCname('invalid_domain', 'cname.codepulse.io').verified).toBe(false);
    expect(service.verifyCname('app.example.com', null as unknown as string).verified).toBe(false);
  });
});
