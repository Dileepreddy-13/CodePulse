import { createHash } from 'node:crypto';

/**
 * HTTP ETag Conditional Response Cache [CACHE-SYS-19]
 * Generates strong SHA-256 ETags and evaluates If-None-Match preconditions.
 */
export class EtagConditionalStoreService {
  private readonly entries = new Map<string, { etag: string; body: string }>();

  public put(key: string, body: string): string {
    const etag = `"${createHash('sha256').update(body).digest('hex').slice(0, 16)}"`;
    this.entries.set(key, { etag, body });
    return etag;
  }

  public evaluateGet(
    key: string,
    ifNoneMatch?: string,
  ): { status: 200 | 304 | 404; etag?: string; body?: string } {
    const entry = this.entries.get(key);
    if (!entry) return { status: 404 };
    if (ifNoneMatch && ifNoneMatch.trim() === entry.etag) {
      return { status: 304, etag: entry.etag };
    }
    return { status: 200, etag: entry.etag, body: entry.body };
  }
}
