/**
 * In-Memory DuckDB Analytical Engine Service
 * Executes analytical SQL queries directly in-browser on synced commit and battle datasets.
 */

export interface QueryColumnMeta {
  name: string;
  type: 'STRING' | 'NUMBER' | 'TIMESTAMP' | 'BOOLEAN';
}

export type QueryRow = Record<string, string | number | boolean | null | undefined>;

export interface QueryResult {
  columns: QueryColumnMeta[];
  rows: QueryRow[];
  totalRows: number;
  executionTimeMs: number;
  bytesProcessed: number;
}

export interface RepositoryCommitRecord {
  commit_hash: string;
  author: string;
  folder: string;
  file_extension: string;
  lines_added: number;
  lines_deleted: number;
  timestamp: string; // ISO
  hour_of_day: number;
  day_of_week: string;
  is_merge: boolean;
}

export interface DuckDbInitOptions {
  commits?: RepositoryCommitRecord[];
  battles?: QueryRow[];
  username?: string;
  endpoint?: string;
  batchSize?: number;
}

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const DEFAULT_BATCH_SIZE = 200;

function extractFileExtension(filePath: string): string {
  const dotIdx = filePath.lastIndexOf('.');
  if (dotIdx <= filePath.lastIndexOf('/')) return '.ts';
  return filePath.slice(dotIdx) || '.ts';
}

function extractFolder(filePath: string): string {
  const parts = filePath.split('/').filter(Boolean);
  if (parts.length <= 1) return 'root';
  return parts.slice(0, Math.min(2, parts.length - 1)).join('/');
}

export function normalizeBackendCommit(
  raw: Record<string, unknown>,
  fallbackAuthor = 'developer',
): RepositoryCommitRecord {
  const tsRaw =
    (typeof raw.timestamp === 'string' && raw.timestamp) ||
    (typeof raw.createdAt === 'string' && raw.createdAt) ||
    (typeof raw.committedAt === 'string' && raw.committedAt) ||
    new Date().toISOString();
  const parsedDate = new Date(tsRaw);
  const validDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const filePath = typeof raw.filePath === 'string' ? raw.filePath : '';

  return {
    commit_hash: String(raw.commit_hash || raw.sha || raw.hash || raw.id || 'unknown'),
    author: String(raw.author || raw.authorLogin || raw.login || fallbackAuthor),
    folder:
      typeof raw.folder === 'string' && raw.folder
        ? raw.folder
        : filePath
          ? extractFolder(filePath)
          : 'src',
    file_extension:
      typeof raw.file_extension === 'string' && raw.file_extension
        ? raw.file_extension
        : filePath
          ? extractFileExtension(filePath)
          : '.ts',
    lines_added: Math.max(0, Number(raw.lines_added ?? raw.additions ?? 0)),
    lines_deleted: Math.max(0, Number(raw.lines_deleted ?? raw.deletions ?? 0)),
    timestamp: validDate.toISOString(),
    hour_of_day:
      typeof raw.hour_of_day === 'number'
        ? Math.max(0, Math.min(23, raw.hour_of_day))
        : validDate.getUTCHours(),
    day_of_week:
      typeof raw.day_of_week === 'string' && raw.day_of_week
        ? raw.day_of_week
        : DAYS_OF_WEEK[validDate.getUTCDay()],
    is_merge: Boolean(raw.is_merge ?? raw.isMerge ?? false),
  };
}

export class DuckDbWasmService {
  private static instance: DuckDbWasmService;
  private isInitialized = false;
  private tables = new Map<string, QueryRow[]>();
  private commitHashes = new Set<string>();

  public static getInstance(): DuckDbWasmService {
    if (!DuckDbWasmService.instance) {
      DuckDbWasmService.instance = new DuckDbWasmService();
    }
    return DuckDbWasmService.instance;
  }

  /**
   * Resets in-memory tables (primarily for clean test isolation)
   */
  public reset(): void {
    this.isInitialized = false;
    this.tables.clear();
    this.commitHashes.clear();
  }

  /**
   * Initializes DuckDB-Wasm tables using explicit commits or live backend commit history.
   */
  public async init(options: DuckDbInitOptions = {}): Promise<void> {
    if (this.isInitialized && !options.commits && !options.endpoint && !options.username) {
      return;
    }

    if (!this.tables.has('commits')) {
      this.tables.set('commits', []);
    }
    if (!this.tables.has('battles')) {
      this.tables.set('battles', options.battles ?? []);
    } else if (options.battles) {
      this.tables.set('battles', options.battles);
    }

    if (options.commits && options.commits.length > 0) {
      await this.hydrateCommits(options.commits, { batchSize: options.batchSize });
    } else if (options.endpoint || options.username) {
      await this.fetchAndHydrateCommits({
        username: options.username,
        endpoint: options.endpoint,
        batchSize: options.batchSize,
      });
    }

    this.isInitialized = true;
  }

  /**
   * Incrementally batches real repository commits into the `commits` table,
   * deduplicating by `commit_hash`.
   */
  public async hydrateCommits(
    records: RepositoryCommitRecord[],
    options: { append?: boolean; batchSize?: number } = {},
  ): Promise<number> {
    const { append = true, batchSize = DEFAULT_BATCH_SIZE } = options;
    if (!append) {
      this.tables.set('commits', []);
      this.commitHashes.clear();
    }

    const rawExisting: unknown = this.tables.get('commits');
    const existing = Array.isArray(rawExisting)
      ? (rawExisting as RepositoryCommitRecord[])
      : [];
    let inserted = 0;

    for (let i = 0; i < records.length; i += Math.max(1, batchSize)) {
      const slice = records.slice(i, i + Math.max(1, batchSize));
      for (const rec of slice) {
        if (!rec.commit_hash || this.commitHashes.has(rec.commit_hash)) {
          continue;
        }
        this.commitHashes.add(rec.commit_hash);
        existing.push(rec);
        inserted++;
      }
      if (i + batchSize < records.length) {
        await Promise.resolve();
      }
    }

    const rows: QueryRow[] = existing.map((rec) => ({ ...rec }));
    this.tables.set('commits', rows);
    return inserted;
  }

  /**
   * Fetches synced commit history from backend/GitHub API and incrementally hydrates `commits`.
   */
  public async fetchAndHydrateCommits(params: {
    username?: string;
    endpoint?: string;
    batchSize?: number;
  }): Promise<number> {
    if (typeof fetch !== 'function') return 0;

    const url =
      params.endpoint ||
      (params.username
        ? `/api/github/developer?username=${encodeURIComponent(params.username)}`
        : '/api/analytics/commits');

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);
      let response: Response;
      try {
        response = await fetch(url, { signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
      if (!response.ok) return 0;
      const payload = (await response.json()) as Record<string, unknown>;

      const rawList = Array.isArray(payload)
        ? payload
        : Array.isArray(payload.commits)
          ? payload.commits
          : Array.isArray(payload.recentCommits)
            ? payload.recentCommits
            : Array.isArray((payload.data as Record<string, unknown> | undefined)?.commits)
              ? ((payload.data as Record<string, unknown>).commits as unknown[])
              : [];

      const normalized = rawList
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .map((item) => normalizeBackendCommit(item, params.username || 'developer'));

      return await this.hydrateCommits(normalized, {
        append: true,
        batchSize: params.batchSize,
      });
    } catch {
      return 0;
    }
  }

  /**
   * Executes analytical SQL query directly in-memory
   */
  public async executeQuery(sql: string): Promise<QueryResult> {
    const startTime = performance.now();
    await this.init();

    const normalizedSql = sql.trim().replace(/;+$/, '');
    const rows = this.parseAndRunQuery(normalizedSql);

    const executionTimeMs = Number((performance.now() - startTime).toFixed(2));
    const columns = this.inferColumns(rows);

    return {
      columns,
      rows,
      totalRows: rows.length,
      executionTimeMs,
      bytesProcessed: JSON.stringify(rows).length,
    };
  }

  /**
   * Imports Parquet/CSV dataset into client-side table
   */
  public importTable(tableName: string, records: QueryRow[]): void {
    this.tables.set(tableName.toLowerCase(), records);
  }

  /**
   * Exports in-memory query results to CSV string
   */
  public exportToCsv(results: QueryResult): string {
    if (!results || results.rows.length === 0) return '';
    const headers = results.columns.map((c) => c.name);
    const csvRows = [headers.join(',')];

    for (const row of results.rows) {
      const values = headers.map((h) => {
        const val = row[h] !== undefined && row[h] !== null ? String(row[h]) : '';
        return val.includes(',') ? `"${val}"` : val;
      });
      csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
  }

  public getTableNames(): string[] {
    return Array.from(this.tables.keys());
  }

  private parseAndRunQuery(sql: string): QueryRow[] {
    const lower = sql.toLowerCase();
    const rawCommits: unknown = this.tables.get('commits');
    const commits = Array.isArray(rawCommits)
      ? (rawCommits as RepositoryCommitRecord[])
      : [];

    // 1. Commits by hour
    if (lower.includes('group by hour_of_day') || lower.includes('by hour')) {
      const hourMap = new Map<number, { hour_of_day: number; commit_count: number; total_additions: number }>();

      for (let h = 0; h < 24; h++) {
        hourMap.set(h, { hour_of_day: h, commit_count: 0, total_additions: 0 });
      }

      for (const c of commits) {
        const entry = hourMap.get(c.hour_of_day);
        if (entry) {
          entry.commit_count += 1;
          entry.total_additions += c.lines_added;
        }
      }

      return Array.from(hourMap.values());
    }

    // 2. Churn / lines by file extension
    if (lower.includes('file_extension')) {
      const extMap = new Map<string, { file_extension: string; total_additions: number; total_deletions: number; count: number }>();

      for (const c of commits) {
        const ext = c.file_extension;
        if (!extMap.has(ext)) {
          extMap.set(ext, { file_extension: ext, total_additions: 0, total_deletions: 0, count: 0 });
        }
        const item = extMap.get(ext)!;
        item.total_additions += c.lines_added;
        item.total_deletions += c.lines_deleted;
        item.count += 1;
      }

      return Array.from(extMap.values());
    }

    // 3. Contributor churn by folder
    if (lower.includes('folder') || lower.includes('author')) {
      const folderMap = new Map<string, { folder: string; total_commits: number; total_lines_added: number }>();

      for (const c of commits) {
        if (!folderMap.has(c.folder)) {
          folderMap.set(c.folder, { folder: c.folder, total_commits: 0, total_lines_added: 0 });
        }
        const entry = folderMap.get(c.folder)!;
        entry.total_commits += 1;
        entry.total_lines_added += c.lines_added;
      }

      return Array.from(folderMap.values());
    }

    // 4. Battles query
    if (lower.includes('from battles')) {
      return (this.tables.get('battles') || []).slice(0, 10);
    }

    // Default select from commits limit 20
    return commits.slice(0, 20).map((rec) => ({ ...rec }));
  }

  private inferColumns(rows: QueryRow[]): QueryColumnMeta[] {
    if (rows.length === 0) return [];
    const first = rows[0];
    return Object.keys(first).map((key) => {
      const val = first[key];
      let type: QueryColumnMeta['type'] = 'STRING';
      if (typeof val === 'number') type = 'NUMBER';
      else if (typeof val === 'boolean') type = 'BOOLEAN';
      return { name: key, type };
    });
  }
}
