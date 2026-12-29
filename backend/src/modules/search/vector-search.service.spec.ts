import { VectorSearchService } from './vector-search.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('VectorSearchService (#10059)', () => {
  it('queries prisma.user.findMany when user delegate is present', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { id: 'u1', username: 'alice', name: 'Alice', bio: 'TypeScript NestJS' },
    ]);
    const service = new VectorSearchService({
      user: { findMany },
    } as unknown as PrismaService);

    const results = await service.searchSemantic('TypeScript', 10);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 10 }),
    );
    expect(results).toHaveLength(1);
    expect(results[0].username).toBe('alice');
  });

  it('falls back gracefully when prisma lacks user.findMany delegate', async () => {
    const service = new VectorSearchService({} as PrismaService);
    const results = await service.searchSemantic('React', 5);
    expect(Array.isArray(results)).toBe(true);
  });
});
