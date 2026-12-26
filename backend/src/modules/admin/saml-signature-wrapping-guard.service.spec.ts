import { SamlSignatureWrappingGuardService } from './saml-signature-wrapping-guard.service';

describe('SamlSignatureWrappingGuardService', () => {
  let service: SamlSignatureWrappingGuardService;

  beforeEach(() => {
    service = new SamlSignatureWrappingGuardService();
  });

  it('detects duplicate hyphenated Assertion tags, duplicate Signatures, and missing Assertion', () => {
    expect(service.validateAssertionStructure('<saml-p:Assertion/><saml-p:Assertion/><ds:Signature/>')).toEqual({
      isValid: false,
      error: 'XSW_DETECTED_MULTIPLE_ASSERTIONS',
    });
    expect(service.validateAssertionStructure('<saml:Assertion><ds:Signature/><ds:Signature/></saml:Assertion>')).toEqual({
      isValid: false,
      error: 'XSW_DETECTED_MULTIPLE_SIGNATURES',
    });
    expect(service.validateAssertionStructure('<saml:Response><ds:Signature/></saml:Response>')).toEqual({
      isValid: false,
      error: 'MISSING_ASSERTION',
    });
  });

  it('accepts a single Assertion with a single Signature', () => {
    expect(service.validateAssertionStructure('<saml2:Assertion><ds:Signature/></saml2:Assertion>')).toEqual({
      isValid: true,
    });
  });
});
