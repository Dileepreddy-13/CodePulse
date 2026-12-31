/**
 * Cosine Similarity Vector Scorer [ANALYTICS-ENG-14]
 * Computes cosine similarity between numeric feature vectors.
 */
export class CosineVectorScorerService {
  public cosineSimilarity(a: ReadonlyArray<number>, b: ReadonlyArray<number>): number {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) return 0;
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
      if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) {
        throw new Error('Vector elements must be finite numbers');
      }
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : Number((dot / denom).toFixed(6));
  }
}
