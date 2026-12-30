import { WorkspaceStateService } from './workspace-state.service';

describe('WorkspaceStateService', () => {
  let service: WorkspaceStateService;
  let mockRocks: any;

  beforeEach(() => {
    mockRocks = { put: jest.fn(), get: jest.fn() };
    service = new WorkspaceStateService(mockRocks);
  });

  it('rejects blank or colon-containing userId and fileId segments', async () => {
    expect(() => service.getWorkspaceKey('u1:other', 'f1')).toThrow();
    expect(() => service.getWorkspaceKey('', 'f1')).toThrow();
    await expect(service.getBreakpoints('u1', 'f1:injected')).rejects.toThrow();
    await expect(service.saveBreakpoints({ userId: 'u1:x', fileId: 'f1', breakpoints: [] })).rejects.toThrow();
  });

  it('generates valid workspace keys', () => {
    expect(service.getWorkspaceKey('user-1', 'file-2')).toBe('ws:user-1:file-2');
  });
});
