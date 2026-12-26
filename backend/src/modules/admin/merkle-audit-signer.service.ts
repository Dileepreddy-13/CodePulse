import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class MerkleAuditSignerService {
  private readonly logger = new Logger(MerkleAuditSignerService.name);

  public computeMerkleRoot(logEntries: string[]): string {
    if (!logEntries || logEntries.length === 0) return '';
    if (!Array.isArray(logEntries) || logEntries.some((e) => typeof e !== 'string')) {
      throw new Error('logEntries must be an array of strings');
    }

    let hashes = logEntries.map((e) =>
      crypto.createHash('sha256').update(Buffer.concat([Buffer.from([0x00]), Buffer.from(e, 'utf8')])).digest('hex')
    );

    while (hashes.length > 1) {
      const nextLevel: string[] = [];
      for (let i = 0; i < hashes.length; i += 2) {
        if (i + 1 < hashes.length) {
          const left = Buffer.from(hashes[i], 'hex');
          const right = Buffer.from(hashes[i + 1], 'hex');
          nextLevel.push(
            crypto.createHash('sha256').update(Buffer.concat([Buffer.from([0x01]), left, right])).digest('hex')
          );
        } else {
          nextLevel.push(hashes[i]); // Odd element carry-over
        }
      }
      hashes = nextLevel;
    }

    return hashes[0];
  }
}
