import { BadRequestException } from '@nestjs/common';

export class RedisNamespacedClient {
  private tenantId: string;
  private inMemoryStore: Map<string, string> = new Map();

  constructor(tenantId: string) {
    if (typeof tenantId !== 'string') {
      throw new BadRequestException('Tenant ID required');
    }
    const sanitized = tenantId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (sanitized.length === 0) {
      throw new BadRequestException('Tenant ID must contain at least one valid character');
    }
    this.tenantId = sanitized;
  }

  private qualifyKey(rawKey: string): string {
    if (typeof rawKey !== 'string' || rawKey.trim().length === 0 || /\s/.test(rawKey)) {
      throw new BadRequestException('Redis key must be a non-empty string without whitespace');
    }
    return `tenant:${this.tenantId}:${rawKey}`;
  }

  async get(key: string): Promise<string | null> {
    return this.inMemoryStore.get(this.qualifyKey(key)) || null;
  }

  async set(key: string, value: string): Promise<void> {
    this.inMemoryStore.set(this.qualifyKey(key), value);
  }

  async del(key: string): Promise<boolean> {
    return this.inMemoryStore.delete(this.qualifyKey(key));
  }

  getQualifiedKey(key: string): string {
    return this.qualifyKey(key);
  }
}
