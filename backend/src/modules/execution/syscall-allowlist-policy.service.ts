/**
 * Seccomp Syscall Allowlist Policy Verifier [EXEC-SANDBOX-03]
 * Validates sandbox seccomp profiles against forbidden dangerous syscalls.
 */
export class SyscallAllowlistPolicyService {
  private static readonly FORBIDDEN = new Set([
    'ptrace',
    'kexec_load',
    'mount',
    'umount2',
    'chroot',
    'reboot',
    'init_module',
  ]);

  public validateProfile(allowedSyscalls: ReadonlyArray<string>): { safe: boolean; violations: string[] } {
    const violations = allowedSyscalls.filter((s) => SyscallAllowlistPolicyService.FORBIDDEN.has(s));
    return { safe: violations.length === 0, violations };
  }
}
