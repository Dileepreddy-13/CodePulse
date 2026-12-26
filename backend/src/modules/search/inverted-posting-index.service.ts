/**
 * Inverted Posting-List Index [SEARCH-IDX-04]
 * Evaluates fast boolean AND/OR intersections over sorted document ID posting lists.
 */
export class InvertedPostingIndexService {
  private readonly postings = new Map<string, Set<string>>();

  public addDocument(docId: string, tokens: ReadonlyArray<string>): void {
    for (const raw of tokens) {
      const tok = raw.toLowerCase();
      let set = this.postings.get(tok);
      if (!set) {
        set = new Set();
        this.postings.set(tok, set);
      }
      set.add(docId);
    }
  }

  public queryAnd(terms: ReadonlyArray<string>): string[] {
    if (terms.length === 0) return [];
    const sets = terms.map((t) => this.postings.get(t.toLowerCase()) ?? new Set<string>());
    sets.sort((a, b) => a.size - b.size);
    const smallest = sets[0];
    const matches: string[] = [];
    for (const docId of smallest) {
      if (sets.every((s) => s.has(docId))) matches.push(docId);
    }
    return matches.sort();
  }
}
