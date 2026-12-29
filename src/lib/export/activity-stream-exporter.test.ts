import { describe, expect, it } from 'vitest';
import {
  buildExportHeaders,
  createActivityExportStream,
  escapeCsvCell,
  ExportAuthorizationError,
  ExportValidationError,
  readExportStreamText,
  sanitizeExportFilename,
  type ActivityExportRecord,
} from './activity-stream-exporter';

async function* asyncRecords(items: ActivityExportRecord[]): AsyncGenerator<ActivityExportRecord> {
  for (const item of items) {
    yield item;
  }
}

const sampleRecords: ActivityExportRecord[] = [
  {
    id: 'act-1',
    userId: 'user-1',
    type: 'COMMIT',
    repository: 'codepulse/app',
    description: 'Fix login redirect, handle "edge" cases',
    xpEarned: 50,
    metadata: { branch: 'main' },
    createdAt: '2026-12-20T10:00:00.000Z',
  },
  {
    id: 'act-2',
    userId: 'user-1',
    type: 'PR_MERGED',
    repository: 'codepulse/api',
    description: '=SUM(A1:A10)',
    xpEarned: 120,
    metadata: { pr: 42 },
    createdAt: '2026-12-20T11:00:00.000Z',
  },
];

describe('Activity Stream Exporter (#8557)', () => {
  it('streams valid RFC 4180 CSV with formula-injection protection and headers', async () => {
    const exporter = createActivityExportStream(asyncRecords(sampleRecords), {
      authenticatedUserId: 'user-1',
      format: 'csv',
      batchSize: 1,
      filenamePrefix: 'my activity/export',
    });

    expect(exporter.headers['Content-Type']).toBe('text/csv; charset=utf-8');
    expect(exporter.headers['Content-Disposition']).toContain('attachment; filename="my-activity-export.csv"');
    expect(exporter.headers['Cache-Control']).toContain('no-store');
    expect(exporter.headers['X-Content-Type-Options']).toBe('nosniff');

    const text = await readExportStreamText(exporter.stream);
    const lines = text.trim().split('\n');
    expect(lines[0]).toBe('id,type,repository,description,xpEarned,createdAt');
    expect(lines[1]).toContain('"Fix login redirect, handle ""edge"" cases"');
    expect(lines[2]).toContain("'=SUM(A1:A10)");

    const stats = exporter.getStats();
    expect(stats.exportedRecords).toBe(2);
    expect(stats.chunksEmitted).toBeGreaterThanOrEqual(3); // header + 2 rows
    expect(stats.bytesEmitted).toBeGreaterThan(0);
  });

  it('streams valid NDJSON chunks', async () => {
    const exporter = createActivityExportStream(asyncRecords(sampleRecords), {
      authenticatedUserId: 'user-1',
      format: 'ndjson',
      batchSize: 2,
    });

    expect(exporter.headers['Content-Type']).toBe('application/x-ndjson; charset=utf-8');
    const text = await readExportStreamText(exporter.stream);
    const parsed = text
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));

    expect(parsed).toHaveLength(2);
    expect(parsed[0].id).toBe('act-1');
    expect(parsed[1].xpEarned).toBe(120);
  });

  it('enforces strict user isolation by rejecting cross-user records', async () => {
    const mixed: ActivityExportRecord[] = [
      ...sampleRecords,
      {
        id: 'act-foreign',
        userId: 'user-2',
        type: 'LOGIN',
        description: 'Should not leak',
        createdAt: '2026-12-20T12:00:00.000Z',
      },
    ];

    const exporter = createActivityExportStream(asyncRecords(mixed), {
      authenticatedUserId: 'user-1',
      format: 'ndjson',
      strictUserIsolation: true,
    });

    await expect(readExportStreamText(exporter.stream)).rejects.toThrow(
      ExportAuthorizationError,
    );
  });

  it('skips cross-user records when strictUserIsolation is false', async () => {
    const mixed: ActivityExportRecord[] = [
      ...sampleRecords,
      {
        id: 'act-foreign',
        userId: 'user-2',
        type: 'LOGIN',
        description: 'Skip me',
        createdAt: '2026-12-20T12:00:00.000Z',
      },
    ];

    const exporter = createActivityExportStream(asyncRecords(mixed), {
      authenticatedUserId: 'user-1',
      format: 'ndjson',
      strictUserIsolation: false,
    });

    const text = await readExportStreamText(exporter.stream);
    expect(text.trim().split('\n')).toHaveLength(2);
    expect(exporter.getStats().skippedCrossUserRecords).toBe(1);
  });

  it('validates required auth userId, format, and batchSize', () => {
    expect(() =>
      createActivityExportStream([], { authenticatedUserId: '', format: 'csv' }),
    ).toThrow(ExportAuthorizationError);

    expect(() =>
      createActivityExportStream([], {
        authenticatedUserId: 'u1',
        format: 'xml' as 'csv',
      }),
    ).toThrow(ExportValidationError);

    expect(() =>
      createActivityExportStream([], {
        authenticatedUserId: 'u1',
        format: 'csv',
        batchSize: 0,
      }),
    ).toThrow(ExportValidationError);
  });

  it('sanitizes filenames and escapes formula cells', () => {
    expect(sanitizeExportFilename('../secret$$name', 'ndjson')).toBe('secret-name.ndjson');
    expect(buildExportHeaders('csv', 'report')['Content-Disposition']).toBe(
      'attachment; filename="report.csv"',
    );
    expect(escapeCsvCell('+cmd')).toBe("'+cmd");
    expect(escapeCsvCell(null)).toBe('');
  });
});
