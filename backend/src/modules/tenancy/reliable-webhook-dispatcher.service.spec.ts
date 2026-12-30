import { ReliableWebhookDispatcher } from './reliable-webhook-dispatcher.service';

describe('ReliableWebhookDispatcher', () => {
  let dispatcher: ReliableWebhookDispatcher;

  beforeEach(() => {
    dispatcher = new ReliableWebhookDispatcher('secret');
  });

  it('rejects invalid attempt, baseMs, and negative/NaN mockFails', () => {
    expect(() => dispatcher.computeBackoffDelay(0)).toThrow();
    expect(() => dispatcher.computeBackoffDelay(Number.NaN)).toThrow();
    expect(() => dispatcher.computeBackoffDelay(1, -10)).toThrow();
    expect(() => dispatcher.simulateDispatch('https://example.com', { event: 'a' } as never, -1)).toThrow();
  });

  it('computes capped exponential backoff and simulates retries cleanly', () => {
    expect(dispatcher.computeBackoffDelay(1, 100)).toBe(100);
    expect(dispatcher.computeBackoffDelay(10, 100)).toBe(5000);
    expect(dispatcher.simulateDispatch('https://example.com', { event: 'a' } as never, 1).delivered).toBe(true);
  });
});
