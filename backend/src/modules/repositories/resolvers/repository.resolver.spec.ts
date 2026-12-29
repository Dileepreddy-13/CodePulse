import { RepositoryResolver } from './repository.resolver';
import { PrismaService } from '../../../prisma/prisma.service';

describe('RepositoryResolver (#10053)', () => {
  it('maps Prisma repository rows to RepositoryEntity without unsafe casts', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'repo-1',
        githubRepoId: 'gh-1',
        userId: 'user-1',
        name: 'codepulse',
        fullName: 'org/codepulse',
        stars: 42,
        forks: 5,
        commits: 100,
        language: 'TypeScript',
        url: 'https://github.com/org/codepulse',
      },
    ]);
    const resolver = new RepositoryResolver({
      repository: { findMany },
    } as unknown as PrismaService);

    const repos = await resolver.repositoriesForUser('user-1', 10);
    expect(repos).toHaveLength(1);
    expect(repos[0]).toEqual({
      id: 'repo-1',
      githubRepoId: 'gh-1',
      userId: 'user-1',
      name: 'codepulse',
      fullName: 'org/codepulse',
      stars: 42,
      forks: 5,
      commits: 100,
      language: 'TypeScript',
      url: 'https://github.com/org/codepulse',
    });
  });

  it('returns empty array when PrismaService is omitted', async () => {
    const resolver = new RepositoryResolver();
    expect(await resolver.repositoriesForUser('user-1')).toEqual([]);
  });
});
