import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LanguageToolchainRouterService } from './language-toolchain-router.service.ts';

describe('LanguageToolchainRouterService (EXEC-SANDBOX-13)', () => {
  it('resolves supported language toolchains and rejects unknown languages', () => {
    const router = new LanguageToolchainRouterService();
    assert.strictEqual(router.resolve('Rust')?.runCmd, './main');
    assert.strictEqual(router.resolve('cobol'), null);
  });
});
