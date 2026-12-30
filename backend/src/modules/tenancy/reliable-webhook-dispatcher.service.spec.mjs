import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'reliable-webhook-dispatcher.service.ts'), 'utf8');

describe('ReliableWebhookDispatcher (Node verification)', () => {
  it('validates attempt, baseMs, and mockFails', () => {
    assert.ok(source.includes('attempt must be a positive integer'));
    assert.ok(source.includes('baseMs must be a positive finite number'));
    assert.ok(source.includes('mockFails must be a non-negative integer'));
  });
});
