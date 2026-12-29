/**
 * Divide-by-Zero Safe DORA Analytics Calculator (Issue #8505)
 */

export interface DoraMetricsInput {
  deployments: number;
  failedDeployments: number;
  windowDays: number;
  totalLeadTimeHours: number;
  totalRecoveryHours: number;
}

export interface DoraMetricsResult {
  deploymentFrequencyPerDay: number;
  changeFailureRatePct: number;
  meanLeadTimeHours: number;
  mttrHours: number;
}

export function calculateSafeDoraMetrics(input: DoraMetricsInput): DoraMetricsResult {
  const deployments = Math.max(0, input.deployments);
  const failed = Math.min(deployments, Math.max(0, input.failedDeployments));
  const days = Math.max(0, input.windowDays);

  return {
    deploymentFrequencyPerDay: days === 0 ? 0 : Number((deployments / days).toFixed(2)),
    changeFailureRatePct: deployments === 0 ? 0 : Number(((failed / deployments) * 100).toFixed(2)),
    meanLeadTimeHours: deployments === 0 ? 0 : Number((input.totalLeadTimeHours / deployments).toFixed(2)),
    mttrHours: failed === 0 ? 0 : Number((input.totalRecoveryHours / failed).toFixed(2)),
  };
}
