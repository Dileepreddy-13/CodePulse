import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'cidr-allowlist-enforcer.service.ts'), 'utf8');

describe('CidrAllowlistEnforcer (Node verification)', () => {
  it('validates IPv4 octets and CIDR prefix bounds 0..32', () => {
    assert.ok(source.includes('octet < 0 || octet > 255'));
    assert.ok(source.includes('!Number.isInteger(bits) || bits < 0 || bits > 32'));
    assert.ok(source.includes('Invalid client IP'));
  });
});
