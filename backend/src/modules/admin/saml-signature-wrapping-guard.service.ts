import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SamlSignatureWrappingGuardService {
  private readonly logger = new Logger(SamlSignatureWrappingGuardService.name);

  public validateAssertionStructure(samlXml: string): { isValid: boolean; error?: string } {
    if (typeof samlXml !== 'string' || samlXml.trim().length === 0) {
      return { isValid: false, error: 'EMPTY_SAML_XML' };
    }

    // Detect missing or duplicate Assertion elements (classic XML Signature Wrapping attack)
    const assertionMatches = samlXml.match(/<([a-zA-Z0-9_-]+:)?Assertion\b/g);
    if (!assertionMatches || assertionMatches.length === 0) {
      return { isValid: false, error: 'MISSING_ASSERTION' };
    }
    if (assertionMatches.length > 1) {
      this.logger.warn('Multiple Assertion elements detected in SAML response. Flagging possible XSW attack.');
      return { isValid: false, error: 'XSW_DETECTED_MULTIPLE_ASSERTIONS' };
    }

    const signatureMatches = samlXml.match(/<([a-zA-Z0-9_-]+:)?Signature\b/g);
    if (!signatureMatches || signatureMatches.length === 0) {
      return { isValid: false, error: 'MISSING_SIGNATURE' };
    }
    if (signatureMatches.length > 1) {
      this.logger.warn('Multiple Signature elements detected in SAML response. Flagging possible XSW attack.');
      return { isValid: false, error: 'XSW_DETECTED_MULTIPLE_SIGNATURES' };
    }

    return { isValid: true };
  }
}
