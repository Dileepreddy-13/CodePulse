import { describe, expect, it } from 'vitest';
import {
  rankAndPaginateSearch,
  scoreSearchRelevance,
} from './relevance-ranker';

describe('Weighted search relevance ranker', () => {
  const corpus = [
    {
      id: 'd1',
      title: 'Binary Tree Guide',
      tags: ['structures'],
      description: 'Learn graph traversal techniques.',
    },
    {
      id: 'd2',
      title: 'Graph',
      tags: ['algorithms'],
      description: 'Core graph theory challenge.',
    },
    {
      id: 'd3',
      title: 'Shortest Path Finder',
      tags: ['graph', 'dijkstra'],
      description: 'Weighted graph algorithms.',
    },
    {
      id: 'd4',
      title: 'Graph Algorithms',
      tags: ['graph'],
      description: 'BFS and DFS walkthrough.',
    },
  ];

  it('ranks exact title matches above prefix, tag, and description matches', () => {
    const res = rankAndPaginateSearch(corpus, 'graph');
    expect(res.results.map((r) => r.item.id)).toEqual(['d2', 'd4', 'd3', 'd1']);
    expect(scoreSearchRelevance(corpus[1], 'graph')).toBeGreaterThan(
      scoreSearchRelevance(corpus[3], 'graph'),
    );
    expect(scoreSearchRelevance(corpus[3], 'graph')).toBeGreaterThan(
      scoreSearchRelevance(corpus[2], 'graph'),
    );
    expect(scoreSearchRelevance(corpus[2], 'graph')).toBeGreaterThan(
      scoreSearchRelevance(corpus[0], 'graph'),
    );
  });

  it('paginates consistently with accurate total and totalPages metadata', () => {
    const page1 = rankAndPaginateSearch(corpus, 'graph', { page: 1, limit: 2 });
    const page2 = rankAndPaginateSearch(corpus, 'graph', { page: 2, limit: 2 });

    expect(page1.total).toBe(4);
    expect(page1.totalPages).toBe(2);
    expect(page1.results.map((r) => r.item.id)).toEqual(['d2', 'd4']);
    expect(page2.results.map((r) => r.item.id)).toEqual(['d3', 'd1']);
  });
});
