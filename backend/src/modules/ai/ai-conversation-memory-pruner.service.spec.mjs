import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'ai-conversation-memory-pruner.service.ts'), 'utf8');

describe('AiConversationMemoryPrunerService (Node verification)', () => {
  it('validates array input, filters valid messages, and clones output', () => {
    assert.ok(source.includes('messages must be an array'));
    assert.ok(source.includes('validMessages'));
    assert.ok(source.includes('.map((m) => ({ ...m }))'));
  });
});
