import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { GitTreeService } from './git-tree.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('GitTreeService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses GITHUB_TOKEN from ConfigService when accessToken is omitted', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        sha: 'abc123',
        truncated: false,
        tree: [
          { path: 'src/index.ts', mode: '100644', type: 'blob', sha: '111' },
        ],
      },
    });

    const configService = {
      get: jest.fn((key: string) =>
        key === 'GITHUB_TOKEN' ? 'cfg-token-123' : undefined,
      ),
    } as unknown as ConfigService;

    const service = new GitTreeService(configService);
    const result = await service.getRepositoryTree('owner/repo', 'main');

    expect(result.sha).toBe('abc123');
    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.stringContaining('/repos/owner/repo/git/trees/main'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer cfg-token-123',
        }),
      }),
    );
  });

  it('prefers explicit accessToken over ConfigService GITHUB_TOKEN', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: { sha: 'def456', truncated: false, tree: [] },
    });

    const configService = {
      get: jest.fn(() => 'cfg-token-123'),
    } as unknown as ConfigService;

    const service = new GitTreeService(configService);
    await service.getRepositoryTree('owner/repo', 'main', undefined, 3, 'user-token-999');

    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer user-token-999',
        }),
      }),
    );
  });

  it('rejects path traversal in subPath', async () => {
    const service = new GitTreeService();
    await expect(
      service.getRepositoryTree('owner/repo', 'main', '../secrets'),
    ).rejects.toThrow(BadRequestException);
  });
});
