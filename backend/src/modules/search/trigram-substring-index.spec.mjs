import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TrigramSubstringIndexService } from './trigram-substring-index.service.ts';

describe('TrigramSubstringIndexService (SEARCH-IDX-05)', () => {
  it('filters candidate files containing all query trigrams', () => {
    const idx = new TrigramSubstringIndexService();
    idx.indexFile('auth.ts', 'export class AuthService {}');
    idx.indexFile('user.ts', 'export class UserService {}');
    assert.deepStrictEqual(idx.candidateFiles('AuthServ'), ['auth.ts']);
  });
});
