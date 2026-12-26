import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

export interface TamperProofReceipt {
  entryHash: string;
  previousHash: string;
  timestamp: number;
  chainedDigest: string;
}

@Injectable()
export class NotaryAuditHasherService {
  private readonly logger = new Logger(NotaryAuditHasherService.name);
  private lastDigest = 'GENESIS';
  private lastTimestamp = -1;

  public createReceipt(logPayload: string, timestamp: number = Date.now()): TamperProofReceipt {
    if (typeof logPayload !== 'string' || logPayload.length === 0) {
      throw new Error('logPayload must be a non-empty string');
    }
    if (!Number.isFinite(timestamp) || timestamp < 0) {
      throw new Error('timestamp must be a finite non-negative number');
    }
    if (timestamp < this.lastTimestamp) {
      throw new Error('timestamp must be monotonically non-decreasing');
    }

    const entryHash = crypto.createHash('sha256').update(logPayload).digest('hex');
    const combined = `${this.lastDigest}:${entryHash}:${timestamp}`;
    const chainedDigest = crypto.createHash('sha256').update(combined).digest('hex');

    const receipt: TamperProofReceipt = {
      entryHash,
      previousHash: this.lastDigest,
      timestamp,
      chainedDigest
    };

    this.lastDigest = chainedDigest;
    this.lastTimestamp = timestamp;
    return receipt;
  }
}
