import { createHash } from 'node:crypto';

/**
 * Content-Addressed Compiled Binary Cache [EXEC-SANDBOX-06]
 * Avoids redundant compilations when identical source + compiler flags are submitted.
 */
export class CompileArtifactMemoService {
  private readonly artifacts = new Map<string, Buffer>();

  public computeKey(language: string, flags: string, source: string): string {
    return createHash('sha256').update(`${language}|${flags}|${source}`).digest('hex');
  }

  public put(key: string, binary: Buffer): void {
    this.artifacts.set(key, Buffer.from(binary));
  }

  public get(key: string): Buffer | null {
    return this.artifacts.get(key) ?? null;
  }
}
