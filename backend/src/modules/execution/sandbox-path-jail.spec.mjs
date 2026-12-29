import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SandboxPathJailService } from './sandbox-path-jail.service.ts';

describe('SandboxPathJailService (EXEC-SANDBOX-18)', () => {
  it('allows relative paths inside jail and blocks .. traversal escapes', () => {
    const jail = new SandboxPathJailService('/var/sandboxes/run-1');
    assert.ok(jail.resolveInsideJail('src/main.ts'));
    assert.strictEqual(jail.resolveInsideJail('../../etc/passwd'), null);
  });
});
