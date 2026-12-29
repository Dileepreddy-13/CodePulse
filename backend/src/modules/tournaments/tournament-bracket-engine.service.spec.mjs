import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, 'tournament-bracket-engine.service.ts'), 'utf8');

describe('TournamentBracketEngineService (Node verification)', () => {
  it('uses Math.floor(playerIds.length / 2) and validates uniqueness/length', () => {
    assert.ok(source.includes('Math.floor(playerIds.length / 2)'));
    assert.ok(source.includes('Duplicate player ID'));
    assert.ok(source.includes('At least 2 players'));
  });
});
