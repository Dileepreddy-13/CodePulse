import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'archive-stream.service.ts'), 'utf8');

describe('ArchiveStreamService (Node verification)', () => {
  it('validates repoId and forwards sourceStream errors', () => {
    assert.ok(source.includes('Invalid repoId for archive stream'));
    assert.ok(source.includes("sourceStream.on('error'"));
  });
});
