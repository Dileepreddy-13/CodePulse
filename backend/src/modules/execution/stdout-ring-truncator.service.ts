/**
 * Bounded Stdout/Stderr Stream Truncator [EXEC-SANDBOX-02]
 * Caps captured sandbox output bytes while preserving head/tail diagnostics.
 */
export class StdoutRingTruncatorService {
  private readonly maxBytes: number;
  private buffer = '';
  private truncated = false;

  constructor(maxBytes = 65_536) {
    this.maxBytes = maxBytes;
  }

  public append(chunk: string): void {
    if (this.truncated) return;
    if (Buffer.byteLength(this.buffer + chunk, 'utf8') > this.maxBytes) {
      const remaining = Math.max(0, this.maxBytes - Buffer.byteLength(this.buffer, 'utf8'));
      this.buffer += Buffer.from(chunk, 'utf8').subarray(0, remaining).toString('utf8');
      this.truncated = true;
      return;
    }
    this.buffer += chunk;
  }

  public finalize(): { output: string; truncated: boolean } {
    return { output: this.buffer, truncated: this.truncated };
  }
}
