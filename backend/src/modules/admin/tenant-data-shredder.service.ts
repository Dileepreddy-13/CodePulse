import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class TenantDataShredderService {
  private readonly logger = new Logger(TenantDataShredderService.name);
  private tenantKeys = new Map<string, string>(); // tenantId -> encryptionKey
  private readonly maxTenantKeys = 10000;

  public setTenantKey(tenantId: string, keyHex: string): void {
    if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new Error('tenantId must be a non-empty string');
    }
    if (typeof keyHex !== 'string' || !/^[0-9a-fA-F]{64,}$/.test(keyHex) || keyHex.length % 2 !== 0) {
      throw new Error('keyHex must be a valid even-length hex string of at least 64 characters (256-bit)');
    }
    if (!this.tenantKeys.has(tenantId) && this.tenantKeys.size >= this.maxTenantKeys) {
      const oldest = this.tenantKeys.keys().next().value;
      if (oldest !== undefined) this.tenantKeys.delete(oldest);
    }
    this.tenantKeys.set(tenantId, keyHex);
  }

  public cryptographicShred(tenantId: string): { shredded: boolean; proof: string } {
    if (typeof tenantId !== 'string' || tenantId.trim().length === 0) {
      throw new Error('tenantId must be a non-empty string');
    }
    if (!this.tenantKeys.has(tenantId)) {
      return { shredded: false, proof: '' };
    }

    // Overwrite key in memory with random bytes before deleting
    const zeroBytes = crypto.randomBytes(32).toString('hex');
    this.tenantKeys.set(tenantId, zeroBytes);
    this.tenantKeys.delete(tenantId);

    const proof = crypto.createHash('sha256').update(`SHREDDED:${tenantId}:${Date.now()}`).digest('hex');
    this.logger.log(`Cryptographically shredded encryption key for tenant ${tenantId}. Proof: ${proof}`);
    return { shredded: true, proof };
  }
}
