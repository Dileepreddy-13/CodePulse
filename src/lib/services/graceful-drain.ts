/**
 * Graceful Shutdown / SIGTERM Drain Coordinator (Issue #8538)
 */

export type DrainHook = {
  name: string;
  close: () => Promise<void> | void;
};

export interface DrainReport {
  signal: string;
  timedOut: boolean;
  closedHooks: string[];
  failedHooks: Array<{ name: string; error: string }>;
  durationMs: number;
}

export class GracefulDrainCoordinator {
  private draining = false;
  private inFlight = 0;
  private readonly hooks: DrainHook[] = [];
  private drainWaiters: Array<() => void> = [];

  registerHook(hook: DrainHook): void {
    this.hooks.push(hook);
  }

  isDraining(): boolean {
    return this.draining;
  }

  /**
   * Attempts to admit a new unit of work. Returns `false` once shutdown begins.
   */
  tryBeginWork(): boolean {
    if (this.draining) return false;
    this.inFlight += 1;
    return true;
  }

  endWork(): void {
    if (this.inFlight > 0) this.inFlight -= 1;
    if (this.inFlight === 0 && this.drainWaiters.length > 0) {
      const waiters = this.drainWaiters;
      this.drainWaiters = [];
      for (const resolve of waiters) resolve();
    }
  }

  getInFlightCount(): number {
    return this.inFlight;
  }

  private waitForInFlight(): Promise<void> {
    if (this.inFlight === 0) return Promise.resolve();
    return new Promise((resolve) => this.drainWaiters.push(resolve));
  }

  async drain(signal = 'SIGTERM', timeoutMs = 10_000): Promise<DrainReport> {
    this.draining = true;
    const startMs = Date.now();
    const safeTimeoutMs = Math.max(1, Math.floor(timeoutMs));
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const closedHooks: string[] = [];
    const failedHooks: Array<{ name: string; error: string }> = [];

    const runShutdown = async () => {
      await this.waitForInFlight();
      for (const hook of this.hooks) {
        try {
          await hook.close();
          closedHooks.push(hook.name);
        } catch (err) {
          failedHooks.push({
            name: hook.name,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    };

    const timeoutPromise = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        timedOut = true;
        resolve();
      }, safeTimeoutMs);
    });

    try {
      await Promise.race([runShutdown(), timeoutPromise]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }

    return {
      signal,
      timedOut,
      closedHooks,
      failedHooks,
      durationMs: Math.max(0, Date.now() - startMs),
    };
  }
}
