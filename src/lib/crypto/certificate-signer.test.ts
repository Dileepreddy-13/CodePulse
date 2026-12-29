import { describe, expect, it } from 'vitest';
import {
  generateEd25519CertificateKeyPair,
  signCertificateEd25519,
  signCertificateHmac,
  verifyCertificateEd25519,
  verifyCertificateHmac,
  type CertificatePayload,
} from './certificate-signer';

const basePayload: CertificatePayload = {
  certificateId: 'cert-2026-001',
  recipientId: 'user-99',
  recipientName: 'Dipak',
  title: 'CodePulse Systems Architect',
  issuedAt: '2026-12-20T00:00:00.000Z',
  expiresAt: '2028-12-20T00:00:00.000Z',
  issuer: 'CodePulse',
  metadata: { score: 98, level: 3 },
};

describe('Certificate Signer (#8555)', () => {
  const hmacSecret = 'super-strong-test-hmac-secret-key-2026';

  it('signs and verifies valid HMAC-SHA256 certificates', () => {
    const signed = signCertificateHmac(basePayload, hmacSecret);
    expect(verifyCertificateHmac(signed, hmacSecret, new Date('2026-12-21T00:00:00Z'))).toEqual({
      valid: true,
      reason: 'VALID',
    });
  });

  it('detects tampering with title, date, or recipient ID on HMAC certificates', () => {
    const signed = signCertificateHmac(basePayload, hmacSecret);

    expect(
      verifyCertificateHmac(
        { ...signed, payload: { ...signed.payload, title: 'Forged Title' } },
        hmacSecret,
      ),
    ).toEqual({ valid: false, reason: 'SIGNATURE_MISMATCH' });

    expect(
      verifyCertificateHmac(
        { ...signed, payload: { ...signed.payload, recipientId: 'attacker' } },
        hmacSecret,
      ),
    ).toEqual({ valid: false, reason: 'SIGNATURE_MISMATCH' });

    expect(
      verifyCertificateHmac(
        { ...signed, payload: { ...signed.payload, issuedAt: '2020-01-01T00:00:00.000Z' } },
        hmacSecret,
      ),
    ).toEqual({ valid: false, reason: 'SIGNATURE_MISMATCH' });
  });

  it('signs, verifies, and detects tampering with Ed25519 certificates', () => {
    const { publicKeyPem, privateKeyPem } = generateEd25519CertificateKeyPair();
    const signed = signCertificateEd25519(basePayload, privateKeyPem);

    expect(
      verifyCertificateEd25519(signed, publicKeyPem, new Date('2026-12-21T00:00:00Z')),
    ).toEqual({ valid: true, reason: 'VALID' });

    expect(
      verifyCertificateEd25519(
        { ...signed, payload: { ...signed.payload, title: 'Tampered Ed25519' } },
        publicKeyPem,
      ),
    ).toEqual({ valid: false, reason: 'SIGNATURE_MISMATCH' });
  });

  it('rejects expired certificates and algorithm mismatches', () => {
    const signed = signCertificateHmac(basePayload, hmacSecret);
    expect(
      verifyCertificateHmac(signed, hmacSecret, new Date('2030-01-01T00:00:00Z')),
    ).toEqual({ valid: false, reason: 'EXPIRED' });

    const { publicKeyPem } = generateEd25519CertificateKeyPair();
    expect(verifyCertificateEd25519(signed, publicKeyPem)).toEqual({
      valid: false,
      reason: 'ALGORITHM_MISMATCH',
    });
  });
});
