import { CostAllocationTagAuditorService } from './cost-allocation-tag-auditor.service';

describe('CostAllocationTagAuditorService', () => {
  let service: CostAllocationTagAuditorService;

  beforeEach(() => {
    service = new CostAllocationTagAuditorService();
  });

  it('handles nullish tags and non-string tag values safely without throwing', () => {
    expect(service.auditResourceTags('res-1', null as unknown as Record<string, string>)).toEqual({
      compliant: false,
      missingTags: ['Environment', 'CostCenter', 'Owner'],
    });
    expect(
      service.auditResourceTags('res-2', {
        Environment: 123 as unknown as string,
        CostCenter: 'CC-100',
        Owner: 'team-a',
      }),
    ).toEqual({
      compliant: false,
      missingTags: ['Environment'],
    });
  });

  it('marks resources with all non-empty required tags as compliant', () => {
    expect(
      service.auditResourceTags('res-3', {
        Environment: 'prod',
        CostCenter: 'CC-100',
        Owner: 'platform',
      }),
    ).toEqual({ compliant: true, missingTags: [] });
  });
});
