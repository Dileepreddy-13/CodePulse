/**
 * DuckDB WASM Query Guardrails — Row Limit & Timeout Enforcement (Issue #8554)
 *
 * Wraps analytical query execution with configurable max row limits and
 * timeout deadlines to prevent browser/worker OOM and runaway queries.
 */

export const DEFAULT_MAX_QUERY_ROWS = 10_000;
export const DEFAULT_QUERY_TIMEOUT_MS = 5_000;

export interface DuckDbGuardOptions {
  maxRows?: number;
  timeoutMs?: number;
}

export interface DuckDbGuardedResult<T> {
  rows: T[];
  rowCount: number;
  elapsedMs: number;
  truncated: boolean;
  maxRowsApplied: number;
  timeoutMsApplied: number;
}

export class DuckDbRowLimitError extends Error {
  constructor(
    public readonly actualRows: number,
    public readonly maxRows: number,
  ) {
    super(
      `DuckDB query exceeded maximum row limit (${actualRows} > ${maxRows}). Narrow your query with WHERE or LIMIT.`,
    );
    this.name = 'DuckDbRowLimitError';
  }
}

export class DuckDbQueryTimeoutError extends Error {
  constructor(public readonly timeoutMs: number) {
    super(`DuckDB query timed out after ${timeoutMs}ms`);
    this.name = 'DuckDbQueryTimeoutError';
  }
}

/**
 * Guards an async DuckDB analytical query with row-limit and timeout protection.
 */
export async function executeGuardedDuckDbQuery<T>(
  sql: string,
  executor: (sql: string, signal: AbortSignal) => Promise<T[]>,
  options?: DuckDbGuardOptions,
): Promise<DuckDbGuardedResult<T>> {
  const trimmedSql = sql.trim();
  if (!trimmedSql) {
    throw new Error('DuckDB query SQL cannot be empty');
  }

  const maxRows = Math.max(
    1,
    Math.floor(options?.maxRows ?? DEFAULT_MAX_QUERY_ROWS),
  );
  const timeoutMs = Math.max(
    1,
    Math.floor(options?.timeoutMs ?? DEFAULT_QUERY_TIMEOUT_MS),
  );

  const controller = new AbortController();
  const startMs = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new DuckDbQueryTimeoutError(timeoutMs));
    }, timeoutMs);
  });

  try {
    const rows = await Promise.race([
      executor(trimmedSql, controller.signal),
      timeoutPromise,
    ]);

    if (!Array.isArray(rows)) {
      throw new Error('DuckDB executor must resolve to an array of rows');
    }

    if (rows.length > maxRows) {
      throw new DuckDbRowLimitError(rows.length, maxRows);
    }

    return {
      rows,
      rowCount: rows.length,
      elapsedMs: Math.max(0, Date.now() - startMs),
      truncated: false,
      maxRowsApplied: maxRows,
      timeoutMsApplied: timeoutMs,
    };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
