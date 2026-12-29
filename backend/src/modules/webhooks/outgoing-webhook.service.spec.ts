import axios from 'axios';
import { OutgoingWebhookService } from './outgoing-webhook.service';

jest.mock('axios');

describe('OutgoingWebhookService', () => {
  let service: OutgoingWebhookService;

  beforeEach(() => {
    service = new OutgoingWebhookService();
    jest.clearAllMocks();
  });

  it('rejects non-positive or non-integer maxRetries', async () => {
    await expect(
      service.dispatchWebhook('https://example.com/hook', 'secret', {
        event: 'battle.completed',
        data: {},
        timestamp: '2026-01-01T00:00:00Z',
      }, 0),
    ).rejects.toThrow('maxRetries must be a positive integer');
  });

  it('uses a stable x-codepulse-delivery header across retry attempts', async () => {
    (axios.post as jest.Mock)
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValueOnce({ status: 200 });

    const res = await service.dispatchWebhook('https://example.com/hook', 'secret', {
      event: 'battle.completed',
      data: { id: 1 },
      timestamp: '2026-01-01T00:00:00Z',
    }, 2);

    expect(res).toEqual({ success: true, statusCode: 200 });
    const h1 = (axios.post as jest.Mock).mock.calls[0][2].headers['x-codepulse-delivery'];
    const h2 = (axios.post as jest.Mock).mock.calls[1][2].headers['x-codepulse-delivery'];
    expect(h1).toBe(h2);
  });
});
