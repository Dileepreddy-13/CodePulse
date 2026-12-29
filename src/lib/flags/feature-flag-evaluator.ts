/**
 * Deterministic Server-Side Feature Flag Evaluator (Issue #8540)
 */

import { createHash } from 'node:crypto';

export interface FeatureFlagConfig {
  key: string;
  enabled: boolean;
  /** Rollout percentage in [0, 100]. */
  rolloutPercentage?: number;
  /** Explicit user IDs that always receive `true`. */
  allowlist?: string[];
  /** Explicit user IDs that always receive `false`. */
  denylist?: string[];
}

export interface FeatureFlagEvaluation {
  flagKey: string;
  enabled: boolean;
  reason: 'MISSING_DEFAULT' | 'DISABLED' | 'ALLOWLIST' | 'DENYLIST' | 'ROLLOUT_IN' | 'ROLLOUT_OUT';
  bucket?: number;
}

/**
 * Deterministic bucket in [0, 99] for `(flagKey, userId)`.
 */
export function computeFlagBucket(flagKey: string, userId: string): number {
  const hash = createHash('sha256')
    .update(`${flagKey}:${userId}`, 'utf8')
    .digest();
  return hash.readUInt32BE(0) % 100;
}

export function evaluateFeatureFlag(
  config: FeatureFlagConfig | undefined,
  userId?: string,
  defaultValue = false,
): FeatureFlagEvaluation {
  if (!config) {
    return {
      flagKey: 'unknown',
      enabled: defaultValue,
      reason: 'MISSING_DEFAULT',
    };
  }

  if (!config.enabled) {
    return {
      flagKey: config.key,
      enabled: false,
      reason: 'DISABLED',
    };
  }

  const normalizedUser = userId?.trim();
  if (normalizedUser && config.denylist?.includes(normalizedUser)) {
    return {
      flagKey: config.key,
      enabled: false,
      reason: 'DENYLIST',
    };
  }
  if (normalizedUser && config.allowlist?.includes(normalizedUser)) {
    return {
      flagKey: config.key,
      enabled: true,
      reason: 'ALLOWLIST',
    };
  }

  const pct = Math.min(100, Math.max(0, config.rolloutPercentage ?? 100));
  if (pct >= 100) {
    return { flagKey: config.key, enabled: true, reason: 'ROLLOUT_IN', bucket: 0 };
  }
  if (pct <= 0 || !normalizedUser) {
    return { flagKey: config.key, enabled: false, reason: 'ROLLOUT_OUT' };
  }

  const bucket = computeFlagBucket(config.key, normalizedUser);
  return {
    flagKey: config.key,
    enabled: bucket < pct,
    reason: bucket < pct ? 'ROLLOUT_IN' : 'ROLLOUT_OUT',
    bucket,
  };
}
