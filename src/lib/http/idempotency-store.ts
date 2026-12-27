/**
 * Idempotency-Key Manager for Mutating POST Routes (Issue #8517)
 */

import { createHash } from 'node:crypto';

export class IdempotencyConflictError extends Error {
  public readonly statusCode = 422;
  constructor(key: string) {
    super(`Idempotency-Key "${key}" was already used with a different request payload`);
    this.name = 'IdempotencyConflictError';
  }
}

interface StoredIdempotencyRecord<T> {
  bodyHash: string;
  response: T;
  expiresAtMs: number;
}

export class IdempotencyKeyStore<T = unknown> {
  private readonly records = new Map<string, StoredIdempotencyRecord<T>>();

  private static hashBody(body: unknown): string {
    return createHash('sha256')
      .update(JSON.stringify(body ?? null), 'utf8')
      .digest('hex');
  }

  async execute(
    idempotencyKey: string | null | undefined,
    requestBody: unknown,
    handler: () => Promise<T>,
    options?: { ttlMs?: number; nowMs?: number },
  ): Promise<{ response: T; replayed: boolean }> {
    const key = idempotencyKey?.trim();
    if (!key) {
      return { response: await handler(), replayed: false };
    }

    const nowMs = options?.nowMs ?? Date.now();
    const ttlMs = Math.max(1, options?.ttlMs ?? 300_000);
    const bodyHash = IdempotencyKeyStore.hashBody(requestBody);

    const existing = this.records.get(key);
    if (existing && nowMs < existing.expiresAtMs) {
      if (existing.bodyHash !== bodyHash) {
        throw new IdempotencyConflictError(key);
      }
      return { response: existing.response, replayed: true };
    }

    const response = await handler();
    this.records.set(key, {
      bodyHash,
      response,
      expiresAtMs: nowMs + ttlMs,
    });
    return { response, replayed: false };
  }
}
