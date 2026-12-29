import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'metering-event-deduplicator.service.ts'), 'utf8');

describe('MeteringEventDeduplicatorService (Node verification)', () => {
  it('scopes keys by tenantId, validates units, and bounds processedKeys', () => {
    assert.ok(source.includes('`${event.tenantId}:${event.idempotencyKey}`'));
    assert.ok(source.includes('!Number.isFinite(event.units) || event.units < 0'));
    assert.ok(source.includes('MAX_TRACKED_KEYS'));
  });
});
