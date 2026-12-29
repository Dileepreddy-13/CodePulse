import { resolve, sep } from 'node:path';

/**
 * Workspace Path Traversal Jail [EXEC-SANDBOX-18]
 * Ensures sandbox file reads/writes remain strictly confined inside the jail root.
 */
export class SandboxPathJailService {
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = resolve(rootDir);
  }

  public resolveInsideJail(relativePath: string): string | null {
    const candidate = resolve(this.rootDir, relativePath);
    if (candidate === this.rootDir || candidate.startsWith(this.rootDir + sep)) {
      return candidate;
    }
    return null;
  }
}
