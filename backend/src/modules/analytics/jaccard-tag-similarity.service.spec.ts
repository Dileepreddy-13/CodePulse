import { JaccardTagSimilarityService } from './jaccard-tag-similarity.service';

describe('JaccardTagSimilarityService', () => {
  let service: JaccardTagSimilarityService;

  beforeEach(() => {
    service = new JaccardTagSimilarityService();
  });

  it('ignores blank/whitespace tags and handles nullish arrays safely', () => {
    expect(service.similarity([' TypeScript ', '  ', ''], ['typescript'])).toBe(1);
    expect(service.similarity(null as unknown as string[], [])).toBe(1);
    expect(service.similarity(null as unknown as string[], ['rust'])).toBe(0);
  });
});
