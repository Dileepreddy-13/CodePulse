import crypto from 'node:crypto';
import { PwnedCheckResult } from '../../types/security';

export class PwnedPasswordDefenderService {
  private readonly compromisedHashes = new Set<string>();

  public registerKnownBreachedHashes(fullSha1Hashes: string[]): void {
    for (const h of fullSha1Hashes) {
      const normalized = h.toUpperCase();
      if (!this.compromisedHashes.has(normalized) && this.compromisedHashes.size >= 100_000) {
        const oldest = this.compromisedHashes.values().next().value;
        if (oldest !== undefined) this.compromisedHashes.delete(oldest);
      }
      this.compromisedHashes.add(normalized);
    }
  }

  public checkPassword(plaintextPassword: string): PwnedCheckResult {
    const sha1 = crypto.createHash('sha1').update(plaintextPassword).digest('hex').toUpperCase();
    const prefix = sha1.slice(0, 5);
    const isPwned = this.compromisedHashes.has(sha1);

    return {
      isPwned,
      prefix,
      hashCount: isPwned ? 1 : 0
    };
  }
}
