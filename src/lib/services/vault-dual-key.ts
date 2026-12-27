/**
 * Dual-Key Grace Period Manager for Vault Key Rotation (Issue #8526)
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export class DualKeyRotationManager {
  private currentKey: string;
  private previousKey: string | null = null;
  private previousKeyExpiresAtMs = 0;

  constructor(initialKey: string) {
    if (!initialKey || initialKey.length < 16) {
      throw new Error('Initial vault key must be at least 16 characters');
    }
    this.currentKey = initialKey;
  }

  rotate(newKey: string, gracePeriodMs: number, nowMs: number = Date.now()): void {
    if (!newKey || newKey.length < 16) {
      throw new Error('New vault key must be at least 16 characters');
    }
    this.previousKey = this.currentKey;
    this.previousKeyExpiresAtMs = nowMs + Math.max(0, gracePeriodMs);
    this.currentKey = newKey;
  }

  sign(payload: string): string {
    return createHmac('sha256', this.currentKey).update(payload, 'utf8').digest('hex');
  }

  private matchesKey(payload: string, signatureHex: string, key: string): boolean {
    try {
      const expected = createHmac('sha256', key).update(payload, 'utf8').digest();
      const actual = Buffer.from(signatureHex, 'hex');
      return expected.length === actual.length && timingSafeEqual(expected, actual);
    } catch {
      return false;
    }
  }

  /**
   * Verifies signatures using the current key, or the previous key while still
   * inside the grace period. Retired keys fail after expiry.
   */
  verify(payload: string, signatureHex: string, nowMs: number = Date.now()): boolean {
    if (this.matchesKey(payload, signatureHex, this.currentKey)) {
      return true;
    }
    if (this.previousKey && nowMs <= this.previousKeyExpiresAtMs) {
      return this.matchesKey(payload, signatureHex, this.previousKey);
    }
    return false;
  }
}
