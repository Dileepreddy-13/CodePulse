import { CosineVectorScorerService } from './cosine-vector-scorer.service';

describe('CosineVectorScorerService', () => {
  let service: CosineVectorScorerService;

  beforeEach(() => {
    service = new CosineVectorScorerService();
  });

  it('handles nullish vectors safely and rejects non-finite elements', () => {
    expect(service.cosineSimilarity(null as unknown as number[], [1, 2])).toBe(0);
    expect(() => service.cosineSimilarity([1, Number.NaN], [1, 2])).toThrow();
    expect(() => service.cosineSimilarity([1, 2], [1, Number.POSITIVE_INFINITY])).toThrow();
  });

  it('computes cosine similarity for valid vectors', () => {
    expect(service.cosineSimilarity([1, 0], [1, 0])).toBe(1);
  });
});
