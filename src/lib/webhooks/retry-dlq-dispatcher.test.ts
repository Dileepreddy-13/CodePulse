import { describe, expect, it, vi } from 'vitest';
import {
  computeWebhookBackoffMs,
  WebhookRetryDispatcher,
} from './retry-dlq-dispatcher';

describe('WebhookRetryDispatcher (#8516)', () => {
  it('computes jittered exponential backoff and routes permanently failed events to DLQ', async () => {
    expect(computeWebhookBackoffMs(1, 100, 1000, () => 0)).toBe(100);
    expect(computeWebhookBackoffMs(3, 100, 1000, () => 0)).toBe(400);

    const dispatcher = new WebhookRetryDispatcher(3);
    const deliver = vi.fn().mockResolvedValue({ ok: false, statusCode: 502 });
    const res = await dispatcher.dispatch(
      { id: 'wh-1', url: 'https://example.com/hook', payload: { event: 'ping' } },
      deliver,
    );

    expect(res.delivered).toBe(false);
    expect(res.movedToDlq).toBe(true);
    expect(res.attempts).toHaveLength(3);
    expect(dispatcher.getDlq()).toHaveLength(1);
  });

  it('succeeds cleanly when retry recovers', async () => {
    const dispatcher = new WebhookRetryDispatcher(3);
    const deliver = vi
      .fn()
      .mockRejectedValueOnce(new Error('network reset'))
      .mockResolvedValueOnce({ ok: true, statusCode: 200 });

    const res = await dispatcher.dispatch(
      { id: 'wh-2', url: 'https://example.com/hook', payload: {} },
      deliver,
    );
    expect(res.delivered).toBe(true);
    expect(res.movedToDlq).toBe(false);
    expect(res.attempts).toHaveLength(2);
  });
});
