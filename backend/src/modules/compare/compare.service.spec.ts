import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CompareService } from './compare.service';

describe('CompareService', () => {
  it('computes Jaccard language similarity and head-to-head battle tallies', async () => {
    const prisma = {
      user: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'u1',
            username: 'alice',
            stats: { commits: 10 },
            rating: { overall: 1500 },
            languages: [{ name: 'TypeScript' }, { name: 'Rust' }],
          })
          .mockResolvedValueOnce({
            id: 'u2',
            username: 'bob',
            stats: { commits: 8 },
            rating: { overall: 1400 },
            languages: [{ name: 'TypeScript' }, { name: 'Go' }],
          }),
      },
      battle: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'b1', winnerId: 'u1' },
          { id: 'b2', winnerId: 'u2' },
          { id: 'b3', winnerId: null },
        ]),
      },
    };

    const service = new CompareService(prisma as unknown as PrismaService);
    const result = await service.compareDevelopers('alice', 'bob');

    expect(result.comparison.winner).toBe('alice');
    expect(result.comparison.jaccardSimilarity).toBe(33);
    expect(result.comparison.sharedLanguages).toEqual(['TypeScript']);
    expect(result.comparison.headToHead).toEqual({
      totalMatches: 3,
      dev1Wins: 1,
      dev2Wins: 1,
      draws: 1,
    });
  });

  it('throws NotFoundException when either developer does not exist', async () => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue(null) },
      battle: { findMany: jest.fn() },
    };
    const service = new CompareService(prisma as unknown as PrismaService);

    await expect(service.compareDevelopers('missing', 'bob')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('returns partial status and structured warnings when one upstream lookup fails', async () => {
    const prisma = {
      user: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'u1',
            username: 'alice',
            stats: { commits: 10 },
            rating: { overall: 1500 },
            languages: [{ name: 'TypeScript' }],
          })
          .mockRejectedValueOnce(new Error('GitHub upstream timeout')),
      },
      battle: { findMany: jest.fn() },
    };
    const service = new CompareService(prisma as unknown as PrismaService);

    const result = await service.compareDevelopers('alice', 'bob');

    expect(result.partial).toBe(true);
    expect(result.developer1?.username).toBe('alice');
    expect(result.developer2).toBeNull();
    expect(result.warnings).toEqual([
      {
        scope: 'developer2',
        target: 'bob',
        message: 'GitHub upstream timeout',
      },
    ]);
    expect(result.comparison.jaccardSimilarity).toBe(0);
    expect(result.comparison.headToHead.totalMatches).toBe(0);
  });

  it('records a structured warning when battle history lookup fails', async () => {
    const prisma = {
      user: {
        findUnique: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'u1',
            username: 'alice',
            stats: { commits: 10 },
            rating: { overall: 1500 },
            languages: [{ name: 'TypeScript' }],
          })
          .mockResolvedValueOnce({
            id: 'u2',
            username: 'bob',
            stats: { commits: 8 },
            rating: { overall: 1400 },
            languages: [{ name: 'TypeScript' }],
          }),
      },
      battle: {
        findMany: jest.fn().mockRejectedValue(new Error('Battle DB unavailable')),
      },
    };
    const service = new CompareService(prisma as unknown as PrismaService);

    const result = await service.compareDevelopers('alice', 'bob');

    expect(result.partial).toBe(true);
    expect(result.warnings).toEqual([
      {
        scope: 'headToHead',
        target: 'alice:bob',
        message: 'Battle DB unavailable',
      },
    ]);
    expect(result.comparison.winner).toBe('alice');
  });

  it('throws ServiceUnavailableException when both upstream lookups fail', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockRejectedValue(new Error('Upstream down')),
      },
      battle: { findMany: jest.fn() },
    };
    const service = new CompareService(prisma as unknown as PrismaService);

    await expect(service.compareDevelopers('alice', 'bob')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
