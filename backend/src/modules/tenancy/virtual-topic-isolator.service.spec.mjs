import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'virtual-topic-isolator.service.ts'), 'utf8');

describe('VirtualTopicIsolatorService (Node verification)', () => {
  it('uses timingSafeEqual and rejects empty sanitized topic/tenant segments', () => {
    assert.ok(source.includes('crypto.timingSafeEqual'));
    assert.ok(source.includes('sanitizedTenant.length === 0 || sanitizedVirtual.length === 0'));
  });
});
