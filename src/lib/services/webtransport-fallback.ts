/**
 * WebTransport Reconnect Backoff & WebSocket Fallback Controller (Issue #8549)
 */

export type TransportKind = 'webtransport' | 'websocket';

export interface ReconnectBackoffOptions {
  baseDelayMs?: number;
  maxDelayMs?: number;
  maxAttempts?: number;
  jitterRatio?: number;
}

export function computeJitteredBackoffMs(
  attempt: number,
  options?: ReconnectBackoffOptions,
  randomFn: () => number = Math.random,
): number {
  const base = Math.max(10, options?.baseDelayMs ?? 200);
  const maxDelay = Math.max(base, options?.maxDelayMs ?? 15_000);
  const jitterRatio = Math.min(1, Math.max(0, options?.jitterRatio ?? 0.2));

  const exp = Math.min(maxDelay, base * 2 ** Math.max(0, attempt - 1));
  const jitter = exp * jitterRatio * randomFn();
  return Math.round(Math.min(maxDelay, exp + jitter));
}

export function selectTransport(
  hasWebTransport: boolean,
  webTransportFailures: number,
  fallbackThreshold = 2,
): TransportKind {
  if (!hasWebTransport || webTransportFailures >= fallbackThreshold) {
    return 'websocket';
  }
  return 'webtransport';
}

export class TransportReconnectController {
  private attempts = 0;
  private readonly maxAttempts: number;
  private readonly options: ReconnectBackoffOptions;

  constructor(options?: ReconnectBackoffOptions) {
    this.options = options ?? {};
    this.maxAttempts = Math.max(1, options?.maxAttempts ?? 5);
  }

  nextRetryDelayMs(randomFn: () => number = Math.random): number | null {
    if (this.attempts >= this.maxAttempts) {
      return null;
    }
    this.attempts += 1;
    return computeJitteredBackoffMs(this.attempts, this.options, randomFn);
  }

  reset(): void {
    this.attempts = 0;
  }

  getAttempts(): number {
    return this.attempts;
  }
}
