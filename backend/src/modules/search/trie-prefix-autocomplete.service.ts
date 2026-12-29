/**
 * Frequency-Ranked Prefix Trie Autocomplete Engine [SEARCH-IDX-02]
 * Serves sub-millisecond prefix completions ordered by popularity score.
 */
interface TrieNode {
  children: Map<string, TrieNode>;
  term?: string;
  weight: number;
}

export class TriePrefixAutocompleteService {
  private readonly root: TrieNode = { children: new Map(), weight: 0 };

  public insert(term: string, weight = 1): void {
    let cur = this.root;
    for (const ch of term.toLowerCase()) {
      let next = cur.children.get(ch);
      if (!next) {
        next = { children: new Map(), weight: 0 };
        cur.children.set(ch, next);
      }
      cur = next;
    }
    cur.term = term;
    cur.weight += weight;
  }

  public suggest(prefix: string, limit = 5): string[] {
    let cur: TrieNode | undefined = this.root;
    for (const ch of prefix.toLowerCase()) {
      cur = cur.children.get(ch);
      if (!cur) return [];
    }
    const collected: Array<{ term: string; weight: number }> = [];
    const dfs = (node: TrieNode): void => {
      if (node.term !== undefined) collected.push({ term: node.term, weight: node.weight });
      for (const child of node.children.values()) dfs(child);
    };
    dfs(cur);
    return collected
      .sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term))
      .slice(0, limit)
      .map((c) => c.term);
  }
}
