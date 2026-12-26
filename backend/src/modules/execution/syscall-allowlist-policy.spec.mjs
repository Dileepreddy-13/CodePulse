import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SyscallAllowlistPolicyService } from './syscall-allowlist-policy.service.ts';

describe('SyscallAllowlistPolicyService (EXEC-SANDBOX-03)', () => {
  it('rejects profiles containing privileged syscalls', () => {
    const svc = new SyscallAllowlistPolicyService();
    assert.deepStrictEqual(svc.validateProfile(['read', 'write', 'exit_group']), { safe: true, violations: [] });
    assert.deepStrictEqual(svc.validateProfile(['read', 'ptrace', 'mount']), {
      safe: false,
      violations: ['ptrace', 'mount'],
    });
  });
});
