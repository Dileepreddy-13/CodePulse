import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

export interface EnterpriseLicense {
  tenantId: string;
  tier: 'ENTERPRISE' | 'PRO';
  maxSeats: number;
  validUntil: number;
  signature: string;
}

@Injectable()
export class OfflineLicenseValidatorService {
  private readonly logger = new Logger(OfflineLicenseValidatorService.name);

  public signLicense(tenantId: string, tier: string, maxSeats: number, validUntil: number, secretKey: string): string {
    if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new Error('tenantId must be a non-empty string');
    }
    if (typeof secretKey !== 'string' || secretKey.length === 0) {
      throw new Error('secretKey must be a non-empty string');
    }
    if (!Number.isInteger(maxSeats) || maxSeats <= 0) {
      throw new Error('maxSeats must be a positive integer');
    }
    if (!Number.isFinite(validUntil) || validUntil <= 0) {
      throw new Error('validUntil must be a positive finite timestamp');
    }

    const payload = `${tenantId}:${tier}:${maxSeats}:${validUntil}`;
    return crypto.createHmac('sha256', secretKey).update(payload).digest('hex');
  }

  public validateLicense(license: EnterpriseLicense, secretKey: string, now: number = Date.now()): boolean {
    if (
      !license ||
      typeof license.tenantId !== 'string' ||
      license.tenantId.trim().length === 0 ||
      typeof license.signature !== 'string' ||
      license.signature.length === 0 ||
      typeof secretKey !== 'string' ||
      secretKey.length === 0 ||
      !Number.isInteger(license.maxSeats) ||
      license.maxSeats <= 0 ||
      !Number.isFinite(license.validUntil) ||
      !Number.isFinite(now)
    ) {
      return false;
    }

    if (license.validUntil <= now) {
      this.logger.warn(`License for ${license.tenantId} has expired.`);
      return false;
    }

    const expected = this.signLicense(license.tenantId, license.tier, license.maxSeats, license.validUntil, secretKey);
    const expectedBuf = Buffer.from(expected, 'utf8');
    const providedBuf = Buffer.from(license.signature, 'utf8');
    if (expectedBuf.length !== providedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuf, providedBuf);
  }
}
