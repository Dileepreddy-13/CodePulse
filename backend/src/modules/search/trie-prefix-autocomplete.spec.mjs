import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TriePrefixAutocompleteService } from './trie-prefix-autocomplete.service.ts';

describe('TriePrefixAutocompleteService (SEARCH-IDX-02)', () => {
  it('returns top weighted completions matching prefix', () => {
    const trie = new TriePrefixAutocompleteService();
    trie.insert('typescript', 10);
    trie.insert('typeorm', 3);
    trie.insert('rust', 20);

    assert.deepStrictEqual(trie.suggest('ty', 5), ['typescript', 'typeorm']);
  });
});
