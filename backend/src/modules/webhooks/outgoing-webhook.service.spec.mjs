import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'outgoing-webhook.service.ts'), 'utf8');

describe('OutgoingWebhookService (Node verification)', () => {
  it('validates maxRetries and computes deliveryId once before retry loop', () => {
    assert.ok(source.includes('!Number.isInteger(maxRetries) || maxRetries < 1'));
    const deliveryIdx = source.indexOf('const deliveryId = `dlv-${crypto.randomUUID()}`');
    const loopIdx = source.indexOf('while (attempt < maxRetries)');
    assert.ok(deliveryIdx > -1 && loopIdx > -1 && deliveryIdx < loopIdx);
  });
});
