/**
 * Timing-Safe HMAC-SHA256 Webhook Signature Verification (Issue #8515)
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export interface WebhookVerifyResult {
  valid: boolean;
  statusCode: 200 | 401;
  reason?: string;
}

export function signWebhookPayload(
  rawBody: string,
  secret: string,
  timestampSec: number,
): string {
  const sig = createHmac('sha256', secret)
    .update(`${timestampSec}.${rawBody}`, 'utf8')
    .digest('hex');
  return `t=${timestampSec},v1=${sig}`;
}

export function verifyWebhookSignature(input: {
  rawBody: string;
  signatureHeader?: string | null;
  secret: string;
  maxAgeSec?: number;
  nowSec?: number;
}): WebhookVerifyResult {
  const header = input.signatureHeader?.trim();
  if (!header) {
    return { valid: false, statusCode: 401, reason: 'Missing webhook signature header' };
  }

  const parts = Object.fromEntries(
    header.split(',').map((pair) => {
      const idx = pair.indexOf('=');
      return idx > 0 ? [pair.slice(0, idx).trim(), pair.slice(idx + 1).trim()] : ['', ''];
    }),
  );

  const ts = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isFinite(ts) || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) {
    return { valid: false, statusCode: 401, reason: 'Malformed webhook signature header' };
  }

  const nowSec = input.nowSec ?? Math.floor(Date.now() / 1000);
  const maxAgeSec = input.maxAgeSec ?? 300;
  if (Math.abs(nowSec - ts) > maxAgeSec) {
    return { valid: false, statusCode: 401, reason: 'Expired webhook timestamp (replay rejected)' };
  }

  const expected = createHmac('sha256', input.secret)
    .update(`${ts}.${input.rawBody}`, 'utf8')
    .digest();
  const actual = Buffer.from(v1, 'hex');

  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return { valid: false, statusCode: 401, reason: 'Invalid webhook signature' };
  }

  return { valid: true, statusCode: 200 };
}
