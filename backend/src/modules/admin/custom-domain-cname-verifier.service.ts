import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class CustomDomainCnameVerifierService {
  private readonly logger = new Logger(CustomDomainCnameVerifierService.name);
  private readonly EXPECTED_CNAME_TARGET = 'cname.codepulse.io';

  public verifyCname(domain: string, resolvedTarget: string): { verified: boolean; domain: string; sslReady: boolean } {
    const normalizedDomain = typeof domain === 'string' ? domain.trim().toLowerCase().replace(/\.+$/, '') : '';
    const normalizedTarget =
      typeof resolvedTarget === 'string' ? resolvedTarget.trim().toLowerCase().replace(/\.+$/, '') : '';

    const isValidDomain = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(
      normalizedDomain,
    );
    const verified = isValidDomain && normalizedTarget === this.EXPECTED_CNAME_TARGET;

    if (verified) {
      this.logger.log(`Domain ${normalizedDomain} verified successfully pointing to ${this.EXPECTED_CNAME_TARGET}`);
    } else {
      this.logger.warn(
        `Domain ${normalizedDomain || '<invalid>'} CNAME mismatch: got ${normalizedTarget || '<empty>'}, expected ${this.EXPECTED_CNAME_TARGET}`,
      );
    }

    return {
      verified,
      domain: normalizedDomain,
      sslReady: verified
    };
  }
}
