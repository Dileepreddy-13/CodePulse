/**
 * Ephemeral Tmpfs Mount Quota Calculator [EXEC-SANDBOX-11]
 * Builds hardened tmpfs mount options (`noexec,nosuid,nodev`) with bounded size.
 */
export class SandboxTmpfsQuotaService {
  public buildMountOption(sizeMb: number, maxInodes = 4096): string {
    const clampedMb = Math.min(512, Math.max(8, Math.floor(sizeMb)));
    return `rw,noexec,nosuid,nodev,size=${clampedMb}m,nr_inodes=${maxInodes}`;
  }
}
