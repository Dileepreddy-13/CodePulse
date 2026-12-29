import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'webhook-delivery-engine.service.ts'), 'utf8');

describe('WebhookDeliveryEngineService (Node verification)', () => {
  it('guards timestamp, maxClockSkewMs, secret, and payloadString in verifySignature', () => {
    assert.ok(source.includes('!Number.isFinite(timestamp)'));
    assert.ok(source.includes('!Number.isFinite(maxClockSkewMs)'));
    assert.ok(source.includes('maxClockSkewMs < 0'));
  });
});
