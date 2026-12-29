/**
 * Character Trigram Substring Index [SEARCH-IDX-05]
 * Narrows candidate files for arbitrary substring queries using 3-gram intersections.
 */
export class TrigramSubstringIndexService {
  private readonly trigrams = new Map<string, Set<string>>();

  private extractTrigrams(text: string): string[] {
    const lower = text.toLowerCase();
    const out: string[] = [];
    for (let i = 0; i <= lower.length - 3; i++) {
      out.push(lower.slice(i, i + 3));
    }
    return out;
  }

  public indexFile(fileId: string, content: string): void {
    for (const tri of this.extractTrigrams(content)) {
      let set = this.trigrams.get(tri);
      if (!set) {
        set = new Set();
        this.trigrams.set(tri, set);
      }
      set.add(fileId);
    }
  }

  public candidateFiles(query: string): string[] {
    const qTris = this.extractTrigrams(query);
    if (qTris.length === 0) return [];
    const sets = qTris.map((t) => this.trigrams.get(t) ?? new Set<string>());
    const first = sets[0];
    return Array.from(first).filter((f) => sets.every((s) => s.has(f))).sort();
  }
}
