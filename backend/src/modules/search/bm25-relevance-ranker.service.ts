/**
 * Okapi BM25 Full-Text Relevance Scorer [SEARCH-IDX-01]
 * Ranks indexed documents using term frequency saturation and inverse document frequency.
 */
export class Bm25RelevanceRankerService {
  private readonly docs = new Map<string, string[]>();
  private readonly k1 = 1.5;
  private readonly b = 0.75;

  public indexDocument(docId: string, text: string): void {
    const tokens = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    this.docs.set(docId, tokens);
  }

  public search(query: string): Array<{ docId: string; score: number }> {
    const terms = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const n = this.docs.size;
    if (n === 0 || terms.length === 0) return [];

    const avgdl =
      Array.from(this.docs.values()).reduce((a, d) => a + d.length, 0) / n;

    const results: Array<{ docId: string; score: number }> = [];
    for (const [docId, tokens] of this.docs.entries()) {
      let score = 0;
      for (const term of terms) {
        let df = 0;
        for (const d of this.docs.values()) {
          if (d.includes(term)) df += 1;
        }
        if (df === 0) continue;
        const idf = Math.log((n - df + 0.5) / (df + 0.5) + 1);
        const tf = tokens.filter((t) => t === term).length;
        const num = tf * (this.k1 + 1);
        const den = tf + this.k1 * (1 - this.b + this.b * (tokens.length / avgdl));
        score += idf * (num / den);
      }
      if (score > 0) results.push({ docId, score: Number(score.toFixed(6)) });
    }
    return results.sort((a, b) => b.score - a.score);
  }
}
