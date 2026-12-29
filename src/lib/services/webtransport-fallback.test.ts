import { describe, expect, it } from 'vitest';
import {
  computeJitteredBackoffMs,
  selectTransport,
  TransportReconnectController,
} from './webtransport-fallback';

describe('WebTransport Fallback & Backoff (#8549)', () => {
  it('falls back to websocket when WebTransport is unavailable or repeatedly fails', () => {
    expect(selectTransport(false, 0)).toBe('websocket');
    expect(selectTransport(true, 0)).toBe('webtransport');
    expect(selectTransport(true, 2)).toBe('websocket');
  });

  it('caps exponential backoff delays and enforces max reconnect attempts', () => {
    const ctrl = new TransportReconnectController({
      baseDelayMs: 100,
      maxDelayMs: 500,
      maxAttempts: 3,
      jitterRatio: 0,
    });
    expect(ctrl.nextRetryDelayMs(() => 0)).toBe(100);
    expect(ctrl.nextRetryDelayMs(() => 0)).toBe(200);
    expect(ctrl.nextRetryDelayMs(() => 0)).toBe(400);
    expect(ctrl.nextRetryDelayMs(() => 0)).toBeNull();
    expect(computeJitteredBackoffMs(10, { baseDelayMs: 100, maxDelayMs: 500 }, () => 1)).toBe(500);
  });
});
