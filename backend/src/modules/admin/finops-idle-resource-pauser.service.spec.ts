import { FinopsIdleResourcePauserService, CloudResource } from './finops-idle-resource-pauser.service';

describe('FinopsIdleResourcePauserService', () => {
  let service: FinopsIdleResourcePauserService;

  beforeEach(() => {
    service = new FinopsIdleResourcePauserService();
  });

  it('rejects invalid idleThresholdMinutes and negative/NaN lastActivityMinutesAgo', () => {
    const res: CloudResource[] = [{ id: 'db-1', type: 'DATABASE', lastActivityMinutesAgo: 10, isPaused: false }];
    expect(() => service.evaluateIdleResources(res, 0)).toThrow();
    expect(() => service.evaluateIdleResources(res, Number.NaN)).toThrow();
    expect(() =>
      service.evaluateIdleResources([{ id: 'db-2', type: 'DATABASE', lastActivityMinutesAgo: -5, isPaused: false }], 60),
    ).toThrow();
  });

  it('pauses idle resources and resumes active paused resources', () => {
    const resources: CloudResource[] = [
      { id: 'c1', type: 'CLUSTER', lastActivityMinutesAgo: 90, isPaused: false },
      { id: 'c2', type: 'SANDBOX', lastActivityMinutesAgo: 0, isPaused: true },
    ];
    expect(service.evaluateIdleResources(resources, 60)).toEqual({ pausedCount: 1, resumedCount: 1 });
    expect(resources[0].isPaused).toBe(true);
    expect(resources[1].isPaused).toBe(false);
  });
});
