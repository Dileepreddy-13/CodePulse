import { ArchiveStreamService } from './archive-stream.service';

describe('ArchiveStreamService', () => {
  let service: ArchiveStreamService;

  beforeEach(() => {
    service = new ArchiveStreamService();
  });

  it('rejects empty, newline, and path-traversal repoIds', () => {
    expect(() => service.streamRepositoryArchive('')).toThrow();
    expect(() => service.streamRepositoryArchive('../secret')).toThrow();
    expect(() => service.streamRepositoryArchive('repo\ninjected')).toThrow();
  });

  it('streams valid repository IDs as application/zstd', () => {
    const res = service.streamRepositoryArchive('codepulse-core');
    expect(res.contentType).toBe('application/zstd');
    expect(res.stream).toBeDefined();
  });
});
