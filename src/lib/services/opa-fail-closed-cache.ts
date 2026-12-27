/**
 * Fail-Closed OPA Policy Cache with TTL Invalidation (Issue #8544)
 */

export interface OpaPolicyInput {
  subject: string;
  action: string;
  resource: string;
}

export interface OpaDecision {
  allow: boolean;
  reason: string;
  cached: boolean;
  failClosed?: boolean;
}

interface CacheEntry {
  allow: boolean;
  reason: string;
  expiresAtMs: number;
}

export class FailClosedOpaClient {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly evaluateRemote: (input: OpaPolicyInput) => Promise<{ allow: boolean; reason?: string }>,
    private readonly options?: { ttlMs?: number; timeoutMs?: number },
  ) {}

  private key(input: OpaPolicyInput): string {
    return `${input.subject}::${input.action}::${input.resource}`;
  }

  async check(input: OpaPolicyInput, nowMs: number = Date.now()): Promise<OpaDecision> {
    const cacheKey = this.key(input);
    const hit = this.cache.get(cacheKey);
    if (hit && nowMs < hit.expiresAtMs) {
      return { allow: hit.allow, reason: hit.reason, cached: true };
    }
    if (hit) {
      this.cache.delete(cacheKey);
    }

    const ttlMs = Math.max(0, this.options?.ttlMs ?? 30_000);
    const timeoutMs = Math.max(1, this.options?.timeoutMs ?? 2_000);

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('OPA evaluation timeout')), timeoutMs);
      });
      const result = await Promise.race([this.evaluateRemote(input), timeout]);
      const allow = Boolean(result.allow);
      const reason = result.reason ?? (allow ? 'policy_allowed' : 'policy_denied');
      if (ttlMs > 0) {
        this.cache.set(cacheKey, {
          allow,
          reason,
          expiresAtMs: nowMs + ttlMs,
        });
      }
      return { allow, reason, cached: false };
    } catch (err) {
      // Fail closed on any policy engine error or timeout
      return {
        allow: false,
        reason: err instanceof Error ? err.message : 'opa_evaluation_error',
        cached: false,
        failClosed: true,
      };
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  invalidate(input?: OpaPolicyInput): void {
    if (!input) {
      this.cache.clear();
      return;
    }
    this.cache.delete(this.key(input));
  }
}
