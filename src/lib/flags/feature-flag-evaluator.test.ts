import { describe, expect, it } from 'vitest';
import {
  computeFlagBucket,
  evaluateFeatureFlag,
} from './feature-flag-evaluator';

describe('Feature Flag Evaluator (#8540)', () => {
  it('returns safe default fallback when flag config is missing', () => {
    expect(evaluateFeatureFlag(undefined, 'u1', false)).toEqual({
      flagKey: 'unknown',
      enabled: false,
      reason: 'MISSING_DEFAULT',
    });
  });

  it('produces deterministic rollout decisions for the same user and flag', () => {
    const cfg = { key: 'new-dashboard', enabled: true, rolloutPercentage: 50 };
    const first = evaluateFeatureFlag(cfg, 'user-alpha');
    const second = evaluateFeatureFlag(cfg, 'user-alpha');
    expect(first).toEqual(second);
    expect(computeFlagBucket('new-dashboard', 'user-alpha')).toBe(first.bucket);
  });

  it('prioritizes denylist and allowlist overrides over percentage rollout', () => {
    const cfg = {
      key: 'beta-ai',
      enabled: true,
      rolloutPercentage: 0,
      allowlist: ['vip-1'],
      denylist: ['blocked-1'],
    };
    expect(evaluateFeatureFlag(cfg, 'vip-1').enabled).toBe(true);
    expect(evaluateFeatureFlag(cfg, 'vip-1').reason).toBe('ALLOWLIST');
    expect(evaluateFeatureFlag(cfg, 'blocked-1').enabled).toBe(false);
    expect(evaluateFeatureFlag(cfg, 'blocked-1').reason).toBe('DENYLIST');
  });
});
