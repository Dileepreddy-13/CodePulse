import { describe, expect, it } from 'vitest';
import {
  classifyRequestPriority,
  shouldAllowRequestUnderLoad,
} from './priority-load-shedder';

describe('Priority-Tier Adaptive Load Shedder (#8523)', () => {
  it('sheds low-priority analytics first while protecting health and auth endpoints', () => {
    expect(classifyRequestPriority('/api/health/live')).toBe('critical');
    expect(classifyRequestPriority('/api/auth/login')).toBe('critical');
    expect(classifyRequestPriority('/api/analytics/dora')).toBe('low');
    expect(classifyRequestPriority('/api/battles')).toBe('normal');

    const spike = { cpuUtilization: 0.78, p95LatencyMs: 500 };
    expect(shouldAllowRequestUnderLoad('critical', spike).allow).toBe(true);
    expect(shouldAllowRequestUnderLoad('normal', spike).allow).toBe(true);
    expect(shouldAllowRequestUnderLoad('low', spike).allow).toBe(false);
  });

  it('sheds normal traffic only under severe overload', () => {
    const severe = { cpuUtilization: 0.95, p95LatencyMs: 1_200 };
    expect(shouldAllowRequestUnderLoad('critical', severe).allow).toBe(true);
    expect(shouldAllowRequestUnderLoad('normal', severe).allow).toBe(false);
  });
});
