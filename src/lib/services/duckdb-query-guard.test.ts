import { describe, expect, it } from 'vitest';
import {
  DuckDbQueryTimeoutError,
  DuckDbRowLimitError,
  executeGuardedDuckDbQuery,
} from './duckdb-query-guard';

describe('DuckDB Query Guard (#8554)', () => {
  it('returns guarded results within row limit and timeout', async () => {
    const result = await executeGuardedDuckDbQuery(
      'SELECT * FROM commits LIMIT 2',
      async () => [{ id: 1 }, { id: 2 }],
      { maxRows: 10, timeoutMs: 500 },
    );
    expect(result.rowCount).toBe(2);
    expect(result.maxRowsApplied).toBe(10);
    expect(result.timeoutMsApplied).toBe(500);
  });

  it('throws DuckDbRowLimitError on oversized result sets', async () => {
    await expect(
      executeGuardedDuckDbQuery(
        'SELECT * FROM huge_table',
        async () => Array.from({ length: 15 }, (_, i) => ({ id: i })),
        { maxRows: 10 },
      ),
    ).rejects.toThrow(DuckDbRowLimitError);
  });

  it('aborts and throws DuckDbQueryTimeoutError on slow queries', async () => {
    let aborted = false;
    await expect(
      executeGuardedDuckDbQuery(
        'SELECT pg_sleep(10)',
        async (_sql, signal) =>
          new Promise((resolve) => {
            signal.addEventListener('abort', () => {
              aborted = true;
            });
            setTimeout(() => resolve([]), 500);
          }),
        { timeoutMs: 25 },
      ),
    ).rejects.toThrow(DuckDbQueryTimeoutError);
    expect(aborted).toBe(true);
  });
});
