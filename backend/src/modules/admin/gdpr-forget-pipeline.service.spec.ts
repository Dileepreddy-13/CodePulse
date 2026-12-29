import { GdprForgetPipelineService } from './gdpr-forget-pipeline.service';

describe('GdprForgetPipelineService', () => {
  let service: GdprForgetPipelineService;

  beforeEach(() => {
    service = new GdprForgetPipelineService();
  });

  it('actually removes matching userId entries from each table', () => {
    const tables: Record<string, string[]> = {
      users: ['u1', 'u2'],
      sessions: ['u1', 'u1', 'u3'],
      logs: ['u2'],
    };

    const res = service.executeForgetCascade('u1', tables);
    expect(res).toEqual({ tablesPurged: 2, anonymizedRecords: 3 });
    expect(tables.users).toEqual(['u2']);
    expect(tables.sessions).toEqual(['u3']);
    expect(tables.logs).toEqual(['u2']);
  });

  it('rejects blank userId or non-object tables', () => {
    expect(() => service.executeForgetCascade('', {})).toThrow();
    expect(() => service.executeForgetCascade('u1', null as unknown as Record<string, string[]>)).toThrow();
  });
});
