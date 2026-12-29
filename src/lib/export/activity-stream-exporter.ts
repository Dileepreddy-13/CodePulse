/**
 * Streaming CSV / NDJSON Activity Exporter (Issue #8557)
 *
 * Streams user activity records incrementally using Web `ReadableStream`
 * so large exports never buffer the entire dataset in memory.
 * Enforces strict tenant/user scoping so records belonging to other users
 * are rejected or filtered out before serialization.
 */

export type ExportFormat = 'csv' | 'ndjson';

export interface ActivityExportRecord {
  id: string;
  userId: string;
  type: string;
  repository?: string;
  description: string;
  xpEarned?: number;
  metadata?: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface StreamExportOptions {
  /** Authenticated user ID — export is strictly scoped to this user. */
  authenticatedUserId: string;
  /** Output serialization format. */
  format: ExportFormat;
  /** Optional filename prefix (sanitized before building Content-Disposition). */
  filenamePrefix?: string;
  /** Optional batch size hint for upstream chunking. */
  batchSize?: number;
  /** Optional custom CSV columns (defaults to standard activity columns). */
  csvColumns?: Array<keyof Pick<ActivityExportRecord, 'id' | 'type' | 'repository' | 'description' | 'xpEarned' | 'createdAt'>>;
  /** Reject entire stream on cross-user record instead of silently skipping. */
  strictUserIsolation?: boolean;
  /** Optional abort signal for client disconnect handling. */
  signal?: AbortSignal;
}

export interface ExportHeadersResult {
  'Content-Type': string;
  'Content-Disposition': string;
  'Cache-Control': string;
  'X-Content-Type-Options': string;
}

export interface ExportStreamStats {
  exportedRecords: number;
  skippedCrossUserRecords: number;
  bytesEmitted: number;
  chunksEmitted: number;
  format: ExportFormat;
}

export class ExportAuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExportAuthorizationError';
  }
}

export class ExportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExportValidationError';
  }
}

const DEFAULT_CSV_COLUMNS: Array<
  keyof Pick<ActivityExportRecord, 'id' | 'type' | 'repository' | 'description' | 'xpEarned' | 'createdAt'>
> = ['id', 'type', 'repository', 'description', 'xpEarned', 'createdAt'];

const FORMULA_INJECTION_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV field according to RFC 4180 and neutralizes
 * spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR).
 */
export function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let text = String(raw);
  if (FORMULA_INJECTION_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Formats an activity record into a single RFC 4180 CSV line with trailing LF.
 */
export function serializeActivityCsvRow(
  record: ActivityExportRecord,
  columns: ReadonlyArray<
    keyof Pick<ActivityExportRecord, 'id' | 'type' | 'repository' | 'description' | 'xpEarned' | 'createdAt'>
  > = DEFAULT_CSV_COLUMNS,
): string {
  return `${columns.map((col) => escapeCsvCell(record[col])).join(',')}\n`;
}

/**
 * Formats an activity record into a single NDJSON line with trailing LF.
 */
export function serializeActivityNdjsonRow(record: ActivityExportRecord): string {
  return `${JSON.stringify({
    id: record.id,
    userId: record.userId,
    type: record.type,
    repository: record.repository ?? null,
    description: record.description,
    xpEarned: record.xpEarned ?? 0,
    metadata: record.metadata ?? null,
    createdAt: record.createdAt,
  })}\n`;
}

/**
 * Sanitizes an export filename prefix to alphanumeric characters, hyphens, and underscores.
 */
export function sanitizeExportFilename(prefix: string | undefined, format: ExportFormat): string {
  const safe = (prefix ?? 'codepulse-activity')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const base = safe.length > 0 ? safe.slice(0, 64) : 'codepulse-activity';
  const ext = format === 'csv' ? 'csv' : 'ndjson';
  return `${base}.${ext}`;
}

/**
 * Builds standard download HTTP headers for CSV or NDJSON streaming responses.
 */
export function buildExportHeaders(
  format: ExportFormat,
  filenamePrefix?: string,
): ExportHeadersResult {
  const filename = sanitizeExportFilename(filenamePrefix, format);
  return {
    'Content-Type':
      format === 'csv'
        ? 'text/csv; charset=utf-8'
        : 'application/x-ndjson; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
  };
}

/**
 * Validates that export options include an authenticated user ID and supported format.
 */
export function validateStreamExportOptions(options: StreamExportOptions): void {
  if (!options.authenticatedUserId || !options.authenticatedUserId.trim()) {
    throw new ExportAuthorizationError(
      'Authenticated user ID is required for activity export',
    );
  }
  if (options.format !== 'csv' && options.format !== 'ndjson') {
    throw new ExportValidationError(
      `Unsupported export format "${String(options.format)}". Expected "csv" or "ndjson".`,
    );
  }
  if (
    options.batchSize !== undefined &&
    (!Number.isInteger(options.batchSize) || options.batchSize < 1 || options.batchSize > 10_000)
  ) {
    throw new ExportValidationError(
      'batchSize must be an integer between 1 and 10000',
    );
  }
}

/**
 * Creates a streaming `ReadableStream<Uint8Array>` from an async/sync iterable of
 * activity records, enforcing user scoping and incremental chunk flushing.
 */
export function createActivityExportStream(
  source: Iterable<ActivityExportRecord> | AsyncIterable<ActivityExportRecord>,
  options: StreamExportOptions,
): {
  stream: ReadableStream<Uint8Array>;
  headers: ExportHeadersResult;
  getStats: () => ExportStreamStats;
} {
  validateStreamExportOptions(options);

  const encoder = new TextEncoder();
  const columns = options.csvColumns ?? DEFAULT_CSV_COLUMNS;
  const authUserId = options.authenticatedUserId.trim();
  const batchSize = options.batchSize ?? 100;
  const strictIsolation = options.strictUserIsolation ?? true;
  const headers = buildExportHeaders(options.format, options.filenamePrefix);

  const stats: ExportStreamStats = {
    exportedRecords: 0,
    skippedCrossUserRecords: 0,
    bytesEmitted: 0,
    chunksEmitted: 0,
    format: options.format,
  };

  const emitText = (controller: ReadableStreamDefaultController<Uint8Array>, text: string) => {
    const chunk = encoder.encode(text);
    stats.bytesEmitted += chunk.byteLength;
    stats.chunksEmitted += 1;
    controller.enqueue(chunk);
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        if (options.format === 'csv') {
          emitText(controller, `${columns.join(',')}\n`);
        }

        let buffer = '';
        let bufferedCount = 0;

        for await (const record of source) {
          if (options.signal?.aborted) {
            controller.error(new Error('Activity export aborted by client'));
            return;
          }

          if (record.userId !== authUserId) {
            if (strictIsolation) {
              throw new ExportAuthorizationError(
                `Cross-user record "${record.id}" rejected during export for user "${authUserId}"`,
              );
            }
            stats.skippedCrossUserRecords += 1;
            continue;
          }

          buffer +=
            options.format === 'csv'
              ? serializeActivityCsvRow(record, columns)
              : serializeActivityNdjsonRow(record);
          bufferedCount += 1;
          stats.exportedRecords += 1;

          if (bufferedCount >= batchSize) {
            emitText(controller, buffer);
            buffer = '';
            bufferedCount = 0;
          }
        }

        if (buffer.length > 0) {
          emitText(controller, buffer);
        }

        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return {
    stream,
    headers,
    getStats: () => ({ ...stats }),
  };
}

/**
 * Convenience helper to consume a streaming export back into UTF-8 text (useful in tests/CLI).
 */
export async function readExportStreamText(
  stream: ReadableStream<Uint8Array>,
): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let output = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      output += decoder.decode(value, { stream: true });
    }
    output += decoder.decode();
    return output;
  } finally {
    reader.releaseLock();
  }
}
