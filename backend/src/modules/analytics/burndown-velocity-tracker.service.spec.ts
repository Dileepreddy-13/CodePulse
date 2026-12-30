import { BurndownVelocityTrackerService } from './burndown-velocity-tracker.service';

describe('BurndownVelocityTrackerService', () => {
  let service: BurndownVelocityTrackerService;

  beforeEach(() => {
    service = new BurndownVelocityTrackerService();
  });

  it('rejects negative/NaN totalPoints and invalid dailyCompleted entries', () => {
    expect(() => service.projectCompletionDays(-10, [5])).toThrow();
    expect(() => service.projectCompletionDays(Number.NaN, [5])).toThrow();
    expect(() => service.projectCompletionDays(50, [5, Number.NaN])).toThrow();
    expect(() => service.projectCompletionDays(50, [5, -2])).toThrow();
  });

  it('projects remaining days accurately', () => {
    expect(service.projectCompletionDays(40, [10, 10])).toBe(2);
    expect(service.projectCompletionDays(20, [10, 10])).toBe(0);
  });
});
