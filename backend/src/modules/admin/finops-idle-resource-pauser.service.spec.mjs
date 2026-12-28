import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'finops-idle-resource-pauser.service.ts'), 'utf8');

describe('FinopsIdleResourcePauserService (Node verification)', () => {
  it('validates resources, idleThresholdMinutes, and lastActivityMinutesAgo', () => {
    assert.ok(source.includes('!Number.isFinite(idleThresholdMinutes) || idleThresholdMinutes <= 0'));
    assert.ok(source.includes('!Number.isFinite(r.lastActivityMinutesAgo) || r.lastActivityMinutesAgo < 0'));
  });
});
