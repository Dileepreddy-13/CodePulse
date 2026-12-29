/**
 * Webhook Dispatcher Exponential Backoff & Dead-Letter Queue (Issue #8516)
 */

export interface WebhookEvent {
  id: string;
  url: string;
  payload: Record<string, unknown>;
}

export interface DeliveryAttemptRecord {
  attempt: number;
  ok: boolean;
  statusCode?: number;
  latencyMs: number;
  error?: string;
}

export interface WebhookDeliveryResult {
  eventId: string;
  delivered: boolean;
  movedToDlq: boolean;
  attempts: DeliveryAttemptRecord[];
  nextRetryDelayMs?: number;
}

export function computeWebhookBackoffMs(
  attempt: number,
  baseDelayMs = 500,
  maxDelayMs = 30_000,
  randomFn: () => number = Math.random,
): number {
  const exp = Math.min(maxDelayMs, baseDelayMs * 2 ** Math.max(0, attempt - 1));
  return Math.round(Math.min(maxDelayMs, exp + exp * 0.2 * randomFn()));
}

export class WebhookRetryDispatcher {
  private readonly dlq: Array<{ event: WebhookEvent; attempts: DeliveryAttemptRecord[] }> = [];

  constructor(private readonly maxAttempts = 5) {}

  async dispatch(
    event: WebhookEvent,
    deliver: (event: WebhookEvent, attempt: number) => Promise<{ ok: boolean; statusCode?: number }>,
  ): Promise<WebhookDeliveryResult> {
    const attempts: DeliveryAttemptRecord[] = [];
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      const start = performance.now();
      try {
        const res = await deliver(event, attempt);
        const latencyMs = Number(Math.max(0, performance.now() - start).toFixed(2));
        attempts.push({ attempt, ok: res.ok, statusCode: res.statusCode, latencyMs });
        if (res.ok) {
          return { eventId: event.id, delivered: true, movedToDlq: false, attempts };
        }
      } catch (err) {
        const latencyMs = Number(Math.max(0, performance.now() - start).toFixed(2));
        attempts.push({
          attempt,
          ok: false,
          latencyMs,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    this.dlq.push({ event, attempts });
    return {
      eventId: event.id,
      delivered: false,
      movedToDlq: true,
      attempts,
      nextRetryDelayMs: computeWebhookBackoffMs(this.maxAttempts),
    };
  }

  getDlq() {
    return [...this.dlq];
  }
}
