/**
 * AbortController Timeout Wrapper for Upstream HTTP Calls (Issue #8541)
 */

export const DEFAULT_UPSTREAM_TIMEOUT_MS = 8_000;

export class UpstreamTimeoutError extends Error {
  public readonly statusCode = 504;

  constructor(
    public readonly url: string,
    public readonly timeoutMs: number,
  ) {
    super(`Upstream request to "${url}" timed out after ${timeoutMs}ms`);
    this.name = 'UpstreamTimeoutError';
  }
}

export function resolveUpstreamTimeoutMs(override?: number): number {
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return Math.floor(override);
  }
  const envVal = Number(process.env.UPSTREAM_API_TIMEOUT_MS);
  if (Number.isFinite(envVal) && envVal > 0) {
    return Math.floor(envVal);
  }
  return DEFAULT_UPSTREAM_TIMEOUT_MS;
}

/**
 * Fetches an external upstream URL with an enforced `AbortController` timeout.
 * Maps abort/timeout failures to `UpstreamTimeoutError` (HTTP 504 Gateway Timeout).
 */
export async function fetchWithUpstreamTimeout(
  url: string,
  init?: RequestInit & { timeoutMs?: number },
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const timeoutMs = resolveUpstreamTimeoutMs(init?.timeoutMs);
  const controller = new AbortController();
  const externalSignal = init?.signal;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const { timeoutMs: _ignore, ...rest } = init ?? {};
    return await fetchImpl(url, { ...rest, signal: controller.signal });
  } catch (err) {
    if (timedOut || (err instanceof Error && err.name === 'AbortError' && timedOut)) {
      throw new UpstreamTimeoutError(url, timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function mapUpstreamErrorToHttpStatus(err: unknown): number {
  if (err instanceof UpstreamTimeoutError) return 504;
  return 502;
}
