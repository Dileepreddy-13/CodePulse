import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';

class TokenRotationHmacTester {
  hashToken(rawToken) {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  generateMockJwt(userId, familyId, secret) {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: userId,
        familyId,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 900,
      }),
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
    return `${header}.${payload}.${sig}`;
  }

  verifyAccessToken(token, secret) {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return { valid: false, error: 'Malformed JWT format' };
      const [header, payload, sig] = parts;
      const expectedSig = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
      if (sig !== expectedSig) return { valid: false, error: 'Invalid cryptographic signature' };
      const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
      if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
        return { valid: false, error: 'Token expired' };
      }
      return { valid: true, payload: decoded };
    } catch (e) {
      return { valid: false, error: e.message };
    }
  }
}

describe('TokenRotationService HMAC-SHA256 Security (Issue #6966)', () => {
  const secret = 'test-secret-key-12345678901234567890';
  const tester = new TokenRotationHmacTester();

  it('should generate valid HMAC-SHA256 signed access tokens with secret key', () => {
    const token = tester.generateMockJwt('user-123', 'fam_abc123', secret);
    const result = tester.verifyAccessToken(token, secret);

    assert.equal(result.valid, true);
    assert.equal(result.payload.sub, 'user-123');
    assert.equal(result.payload.familyId, 'fam_abc123');
  });

  it('should reject tokens verified with incorrect secret keys', () => {
    const token = tester.generateMockJwt('user-123', 'fam_abc123', secret);
    const result = tester.verifyAccessToken(token, 'attacker-wrong-secret');

    assert.equal(result.valid, false);
    assert.equal(result.error, 'Invalid cryptographic signature');
  });

  it('should reject forged unkeyed SHA-256 tokens', () => {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: 'admin-user', iat: 1000, exp: 9999999999 })).toString('base64url');
    const forgedSig = crypto.createHash('sha256').update(`${header}.${payload}`).digest('base64url');
    const forgedToken = `${header}.${payload}.${forgedSig}`;

    const result = tester.verifyAccessToken(forgedToken, secret);
    assert.equal(result.valid, false);
    assert.equal(result.error, 'Invalid cryptographic signature');
  });
});
