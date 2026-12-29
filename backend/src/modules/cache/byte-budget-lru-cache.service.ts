/**
 * Byte-Size-Bounded LRU Cache [CACHE-SYS-10]
 * Enforces an exact maximum byte budget rather than fixed item count.
 */
export class ByteBudgetLruCacheService {
  private readonly maxBytes: number;
  private currentBytes = 0;
  private readonly map = new Map<string, { payload: string; bytes: number }>();

  constructor(maxBytes = 1024) {
    this.maxBytes = maxBytes;
  }

  public set(key: string, payload: string): boolean {
    const bytes = Buffer.byteLength(payload, 'utf8');
    if (bytes > this.maxBytes) return false;

    const existing = this.map.get(key);
    if (existing) {
      this.currentBytes -= existing.bytes;
      this.map.delete(key);
    }

    while (this.currentBytes + bytes > this.maxBytes && this.map.size > 0) {
      const oldestKey = this.map.keys().next().value!;
      const oldest = this.map.get(oldestKey)!;
      this.currentBytes -= oldest.bytes;
      this.map.delete(oldestKey);
    }

    this.map.set(key, { payload, bytes });
    this.currentBytes += bytes;
    return true;
  }

  public get(key: string): string | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.payload;
  }

  public usedBytes(): number {
    return this.currentBytes;
  }
}
