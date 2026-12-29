import { describe, expect, it } from 'vitest';
import { calculateSafeDoraMetrics } from './dora-safe-metrics';

describe('calculateSafeDoraMetrics (#8505)', () => {
  it('returns 0 cleanly when denominators are zero', () => {
    expect(
      calculateSafeDoraMetrics({
        deployments: 0,
        failedDeployments: 0,
        windowDays: 0,
        totalLeadTimeHours: 0,
        totalRecoveryHours: 0,
      }),
    ).toEqual({
      deploymentFrequencyPerDay: 0,
      changeFailureRatePct: 0,
      meanLeadTimeHours: 0,
      mttrHours: 0,
    });
  });

  it('computes accurate non-zero DORA metrics', () => {
    expect(
      calculateSafeDoraMetrics({
        deployments: 10,
        failedDeployments: 2,
        windowDays: 5,
        totalLeadTimeHours: 25,
        totalRecoveryHours: 4,
      }),
    ).toEqual({
      deploymentFrequencyPerDay: 2,
      changeFailureRatePct: 20,
      meanLeadTimeHours: 2.5,
      mttrHours: 2,
    });
  });
});
