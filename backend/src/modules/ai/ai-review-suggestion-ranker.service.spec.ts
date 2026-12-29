import { AiReviewSuggestionRankerService } from './ai-review-suggestion-ranker.service';

describe('AiReviewSuggestionRankerService', () => {
  let service: AiReviewSuggestionRankerService;

  beforeEach(() => {
    service = new AiReviewSuggestionRankerService();
  });

  it('clamps NaN and out-of-range confidenceScore values without breaking sort order', () => {
    const ranked = service.rankSuggestions([
      { category: 'style', confidenceScore: Number.NaN } as never,
      { category: 'security', confidenceScore: 0.9 } as never,
      { category: 'bug', confidenceScore: 5.0 } as never,
    ]);

    expect(ranked.highestPriorityCategory).toBe('security');
    expect(ranked.suggestions.map((s) => s.category)).toEqual(['security', 'bug', 'style']);
  });
});
