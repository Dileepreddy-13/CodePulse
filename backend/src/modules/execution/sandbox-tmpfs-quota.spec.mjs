import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SandboxTmpfsQuotaService } from './sandbox-tmpfs-quota.service.ts';

describe('SandboxTmpfsQuotaService (EXEC-SANDBOX-11)', () => {
  it('clamps tmpfs size and includes hardened security mount flags', () => {
    const svc = new SandboxTmpfsQuotaService();
    const opt = svc.buildMountOption(1024, 2048);
    assert.ok(opt.includes('noexec,nosuid,nodev'));
    assert.ok(opt.includes('size=512m'));
    assert.ok(opt.includes('nr_inodes=2048'));
  });
});
