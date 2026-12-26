import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SandboxEnvSanitizerService } from './sandbox-env-sanitizer.service.ts';

describe('SandboxEnvSanitizerService (EXEC-SANDBOX-16)', () => {
  it('strips JWT_SECRET and DATABASE_URL while keeping safe PATH/LANG keys', () => {
    const sanitizer = new SandboxEnvSanitizerService();
    const out = sanitizer.sanitize({
      PATH: '/usr/bin',
      DATABASE_URL: 'postgres://secret',
      JWT_SECRET: 'supersecret',
    });
    assert.deepStrictEqual(out, { PATH: '/usr/bin' });
  });
});
