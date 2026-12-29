import { IntentDecomposerService } from './intent-decomposer.service';
import { PrismaService } from '../../prisma/prisma.service';
import { VectorSearchService } from './vector-search.service';

describe('IntentDecomposerService (#10056)', () => {
  const redisMock = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
  } as unknown as ConstructorParameters<typeof IntentDecomposerService>[1];

  const vectorMock = {
    searchSemantic: jest.fn().mockResolvedValue([]),
    generateEmbedding: jest.fn().mockReturnValue(new Array(16).fill(0.25)),
    cosineSimilarity: jest.fn().mockReturnValue(0.85),
  } as unknown as VectorSearchService;

  it('queries prisma.user.findMany when user delegate is available', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'u1',
        username: 'dev1',
        name: 'Dev One',
        avatarUrl: null,
        bio: 'Rust developer',
        location: 'USA',
        languages: [{ name: 'Rust', bytes: 1000 }],
        battleRating: { elo: 1600 },
        rating: { elo: 1600 },
        stats: { totalCommits: 100 },
        _count: { battlesAsChallenger: 1, battlesAsOpponent: 1, wonBattles: 1 },
      },
    ]);
    const service = new IntentDecomposerService(
      { user: { findMany } } as unknown as PrismaService,
      redisMock,
      vectorMock,
    );

    const res = await service.smartSearch('rust developers in usa');
    expect(findMany).toHaveBeenCalled();
    expect(res.results.length).toBeGreaterThanOrEqual(1);
  });

  it('returns fallback results when prisma lacks user.findMany', async () => {
    const service = new IntentDecomposerService(
      {} as PrismaService,
      redisMock,
      vectorMock,
    );
    const res = await service.smartSearch('typescript');
    expect(Array.isArray(res.results)).toBe(true);
  });
});
