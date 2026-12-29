import { RankedReviewSuggestions, ReviewSuggestion } from '../../types/ai';

export class AiReviewSuggestionRankerService {
  rankSuggestions(suggestions: ReviewSuggestion[]): RankedReviewSuggestions {
    if (!Array.isArray(suggestions)) {
      throw new Error('suggestions must be an array');
    }

    const categoryWeights: Record<string, number> = {
      'security': 100,
      'bug': 75,
      'performance': 50,
      'style': 25
    };

    const normalizedScore = (raw: number): number => {
      if (!Number.isFinite(raw)) return 0;
      return Math.min(1, Math.max(0, raw));
    };

    const scored = [...suggestions].sort((a, b) => {
      const scoreA = (categoryWeights[a.category] || 10) * normalizedScore(a.confidenceScore);
      const scoreB = (categoryWeights[b.category] || 10) * normalizedScore(b.confidenceScore);
      return scoreB - scoreA;
    });

    const ranked = scored.map((s, idx) => ({ ...s, rank: idx + 1 }));
    const highestPriority = ranked.length > 0 ? ranked[0].category : 'none';

    return {
      suggestions: ranked,
      highestPriorityCategory: highestPriority
    };
  }
}
