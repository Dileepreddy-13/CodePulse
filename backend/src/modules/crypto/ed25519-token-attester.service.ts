import { generateKeyPairSync, sign, verify } from 'node:crypto';

/**
 * Ed25519 Asymmetric Payload Signer & Short-Lived Claim Verifier [CRYPTO-GUARD-05]
 * Signs compact JSON capability claims with Ed25519 and validates expiry bounds.
 */

export interface SignedClaimToken {
  payloadB64: string;
  signatureB64: string;
}

export class Ed25519TokenAttesterService {
  public createKeyPair(): { publicKeyPem: string; privateKeyPem: string } {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    return {
      publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      privateKeyPem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    };
  }

  public issueClaim(
    claims: Record<string, unknown>,
    privateKeyPem: string,
    ttlSeconds = 300,
    nowSec = Math.floor(Date.now() / 1000),
  ): SignedClaimToken {
    const payload = JSON.stringify({ ...claims, iat: nowSec, exp: nowSec + ttlSeconds });
    const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
    const sig = sign(null, Buffer.from(payloadB64, 'utf8'), privateKeyPem);
    return { payloadB64, signatureB64: sig.toString('base64url') };
  }

  public verifyClaim(
    token: SignedClaimToken,
    publicKeyPem: string,
    nowSec = Math.floor(Date.now() / 1000),
  ): Record<string, unknown> | null {
    const ok = verify(
      null,
      Buffer.from(token.payloadB64, 'utf8'),
      publicKeyPem,
      Buffer.from(token.signatureB64, 'base64url'),
    );
    if (!ok) return null;
    try {
      const parsed: unknown = JSON.parse(
        Buffer.from(token.payloadB64, 'base64url').toString('utf8'),
      );
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }
      const record = parsed as Record<string, unknown>;
      if (typeof record.exp !== 'number' || record.exp < nowSec) {
        return null;
      }
      return record;
    } catch {
      return null;
    }
  }
}
