import { PrismaService } from '../../../prisma/prisma.service';
import { UserResolver } from './user.resolver';

describe('UserResolver', () => {
  it('batches teamMetrics queries via groupBy delegates without unsafe casts', async () => {
    const prismaMock = {
      repository: {
        findMany: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([
          { userId: 'u1', _count: { _all: 4 }, _sum: { stars: 25 } },
        ]),
      },
      battle: {
        count: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([
          { winnerId: 'u1', _count: { _all: 3 } },
        ]),
      },
      userBadge: {
        count: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([
          { userId: 'u1', _count: { _all: 2 } },
        ]),
      },
    } as unknown as PrismaService;

    const resolver = new UserResolver(prismaMock);
    const metrics = await resolver.teamMetrics('u1');

    expect(metrics).toEqual({
      totalRepositories: 4,
      totalStars: 25,
      battlesWon: 3,
      badgeCount: 2,
    });
  });

  it('returns empty team metrics when prisma delegates are unavailable', async () => {
    const prismaMock = {} as unknown as PrismaService;
    const resolver = new UserResolver(prismaMock);

    const metrics = await resolver.teamMetrics('u2');
    expect(metrics).toEqual({
      totalRepositories: 0,
      totalStars: 0,
      battlesWon: 0,
      badgeCount: 0,
    });
  });
});
