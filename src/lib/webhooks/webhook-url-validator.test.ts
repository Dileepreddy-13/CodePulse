import { describe, expect, it } from 'vitest';
import { validateWebhookTargetUrl } from './webhook-url-validator';

describe('validateWebhookTargetUrl (#8476)', () => {
  it('accepts public https URLs and rejects http, localhost, private IPs, and invalid URLs with 400', () => {
    expect(validateWebhookTargetUrl('https://hooks.example.com/events').statusCode).toBe(200);
    expect(validateWebhookTargetUrl('http://hooks.example.com/events').statusCode).toBe(400);
    expect(validateWebhookTargetUrl('https://localhost/hook').statusCode).toBe(400);
    expect(validateWebhookTargetUrl('https://10.0.0.1/hook').statusCode).toBe(400);
    expect(validateWebhookTargetUrl('not-a-url').statusCode).toBe(400);
  });
});
