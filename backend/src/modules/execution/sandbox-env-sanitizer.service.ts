/**
 * Sandbox Environment Variable Sanitizer [EXEC-SANDBOX-16]
 * Strips host credentials and passes only explicitly allowlisted env vars to child processes.
 */
export class SandboxEnvSanitizerService {
  private static readonly SAFE_KEYS = new Set(['PATH', 'LANG', 'LC_ALL', 'HOME', 'TMPDIR']);

  public sanitize(hostEnv: Record<string, string | undefined>): Record<string, string> {
    const clean: Record<string, string> = {};
    for (const [key, val] of Object.entries(hostEnv)) {
      if (SandboxEnvSanitizerService.SAFE_KEYS.has(key) && typeof val === 'string') {
        clean[key] = val;
      }
    }
    return clean;
  }
}
