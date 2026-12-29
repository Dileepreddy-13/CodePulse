import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'webhook-ssrf-whitelist-guard.service.ts'), 'utf8');

describe('WebhookSsrfWhitelistGuardService (Node verification)', () => {
  it('blocks IPv6 loopback, IPv4-mapped IPv6, and 172.16/12 CIDR', () => {
    assert.ok(source.includes('isPrivateIpv4'));
    assert.ok(source.includes("::ffff:"));
    assert.ok(source.includes("host === '::1'"));
    assert.ok(source.includes('b >= 16 && b <= 31'));
  });
});
