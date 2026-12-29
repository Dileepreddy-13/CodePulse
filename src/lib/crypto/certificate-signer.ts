/**
 * Cryptographic Certificate Signing & Verification (Issue #8555)
 *
 * Supports both HMAC-SHA256 (symmetric) and Ed25519 (asymmetric) signing over
 * canonicalized certificate payloads so verification detects any tampering with
 * titles, dates, recipient IDs, or issuer fields using constant-time comparison.
 */

import {
  createHmac,
  generateKeyPairSync,
  sign as cryptoSign,
  timingSafeEqual,
  verify as cryptoVerify,
} from 'node:crypto';

export type CertificateAlgorithm = 'HMAC-SHA256' | 'Ed25519';

export interface CertificatePayload {
  certificateId: string;
  recipientId: string;
  recipientName: string;
  title: string;
  issuedAt: string; // ISO-8601
  expiresAt?: string | null;
  issuer: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface SignedCertificate {
  payload: CertificatePayload;
  algorithm: CertificateAlgorithm;
  keyId: string;
  signature: string; // base64url
  canonicalDigestInput: string;
}

export interface CertificateVerificationResult {
  valid: boolean;
  reason?:
    | 'VALID'
    | 'SIGNATURE_MISMATCH'
    | 'ALGORITHM_MISMATCH'
    | 'KEY_NOT_FOUND'
    | 'EXPIRED'
    | 'MALFORMED_PAYLOAD';
}

/**
 * Recursively sorts object keys for deterministic canonical JSON serialization.
 */
export function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const entry = (value as Record<string, unknown>)[key];
      if (entry !== undefined) {
        sorted[key] = canonicalizeValue(entry);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalizeCertificatePayload(payload: CertificatePayload): string {
  return JSON.stringify(
    canonicalizeValue({
      certificateId: payload.certificateId,
      recipientId: payload.recipientId,
      recipientName: payload.recipientName,
      title: payload.title,
      issuedAt: payload.issuedAt,
      expiresAt: payload.expiresAt ?? null,
      issuer: payload.issuer,
      metadata: payload.metadata ?? {},
    }),
  );
}

export function generateEd25519CertificateKeyPair(): {
  publicKeyPem: string;
  privateKeyPem: string;
} {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    privateKeyPem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  };
}

function isValidPayload(payload: CertificatePayload): boolean {
  if (!payload || typeof payload !== 'object') return false;
  return Boolean(
    payload.certificateId?.trim() &&
      payload.recipientId?.trim() &&
      payload.recipientName?.trim() &&
      payload.title?.trim() &&
      payload.issuedAt?.trim() &&
      payload.issuer?.trim(),
  );
}

export function signCertificateHmac(
  payload: CertificatePayload,
  secretKey: string,
  keyId = 'hmac-v1',
): SignedCertificate {
  if (!isValidPayload(payload)) {
    throw new Error('Invalid certificate payload: required fields missing');
  }
  if (!secretKey || secretKey.length < 16) {
    throw new Error('HMAC secret key must be at least 16 characters');
  }
  const canonical = canonicalizeCertificatePayload(payload);
  const sig = createHmac('sha256', secretKey)
    .update(canonical, 'utf8')
    .digest('base64url');

  return {
    payload: { ...payload },
    algorithm: 'HMAC-SHA256',
    keyId,
    signature: sig,
    canonicalDigestInput: canonical,
  };
}

export function verifyCertificateHmac(
  cert: SignedCertificate,
  secretKey: string,
  now: Date = new Date(),
): CertificateVerificationResult {
  if (cert.algorithm !== 'HMAC-SHA256') {
    return { valid: false, reason: 'ALGORITHM_MISMATCH' };
  }
  if (!isValidPayload(cert.payload)) {
    return { valid: false, reason: 'MALFORMED_PAYLOAD' };
  }
  if (cert.payload.expiresAt) {
    const exp = Date.parse(cert.payload.expiresAt);
    if (!Number.isNaN(exp) && now.getTime() > exp) {
      return { valid: false, reason: 'EXPIRED' };
    }
  }

  const canonical = canonicalizeCertificatePayload(cert.payload);
  const expected = createHmac('sha256', secretKey)
    .update(canonical, 'utf8')
    .digest();
  const actual = Buffer.from(cert.signature, 'base64url');

  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return { valid: false, reason: 'SIGNATURE_MISMATCH' };
  }
  return { valid: true, reason: 'VALID' };
}

export function signCertificateEd25519(
  payload: CertificatePayload,
  privateKeyPem: string,
  keyId = 'ed25519-v1',
): SignedCertificate {
  if (!isValidPayload(payload)) {
    throw new Error('Invalid certificate payload: required fields missing');
  }
  const canonical = canonicalizeCertificatePayload(payload);
  const signature = cryptoSign(null, Buffer.from(canonical, 'utf8'), privateKeyPem).toString(
    'base64url',
  );
  return {
    payload: { ...payload },
    algorithm: 'Ed25519',
    keyId,
    signature,
    canonicalDigestInput: canonical,
  };
}

export function verifyCertificateEd25519(
  cert: SignedCertificate,
  publicKeyPem: string,
  now: Date = new Date(),
): CertificateVerificationResult {
  if (cert.algorithm !== 'Ed25519') {
    return { valid: false, reason: 'ALGORITHM_MISMATCH' };
  }
  if (!isValidPayload(cert.payload)) {
    return { valid: false, reason: 'MALFORMED_PAYLOAD' };
  }
  if (cert.payload.expiresAt) {
    const exp = Date.parse(cert.payload.expiresAt);
    if (!Number.isNaN(exp) && now.getTime() > exp) {
      return { valid: false, reason: 'EXPIRED' };
    }
  }

  try {
    const canonical = canonicalizeCertificatePayload(cert.payload);
    const sigBuf = Buffer.from(cert.signature, 'base64url');
    const ok = cryptoVerify(null, Buffer.from(canonical, 'utf8'), publicKeyPem, sigBuf);
    return { valid: ok, reason: ok ? 'VALID' : 'SIGNATURE_MISMATCH' };
  } catch {
    return { valid: false, reason: 'SIGNATURE_MISMATCH' };
  }
}
