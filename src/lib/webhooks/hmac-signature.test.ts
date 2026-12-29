import { describe, expect, it } from 'vitest';
import { signWebhookPayload, verifyWebhookSignature } from './hmac-signature';

describe('Webhook HMAC-SHA256 Verification (#8515)', () => {
  const secret = 'whsec_test_secret_key_123456';
  const body = JSON.stringify({ event: 'battle.completed', id: 'b1' });

  it('accepts valid signatures and rejects missing, malformed, or expired replays with 401', () => {
    const nowSec = 1_700_000_000;
    const header = signWebhookPayload(body, secret, nowSec);

    expect(
      verifyWebhookSignature({ rawBody: body, signatureHeader: header, secret, nowSec }),
    ).toEqual({ valid: true, statusCode: 200 });

    expect(
      verifyWebhookSignature({ rawBody: body, signatureHeader: null, secret, nowSec }).statusCode,
    ).toBe(401);

    expect(
      verifyWebhookSignature({ rawBody: body, signatureHeader: 't=bad,v1=xyz', secret, nowSec })
        .statusCode,
    ).toBe(401);

    // Replay outside 300s window
    expect(
      verifyWebhookSignature({
        rawBody: body,
        signatureHeader: header,
        secret,
        maxAgeSec: 300,
        nowSec: nowSec + 301,
      }).statusCode,
    ).toBe(401);
  });
});
